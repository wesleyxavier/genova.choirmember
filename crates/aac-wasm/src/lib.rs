//! Pure-Rust AAC-LC → ISO-BMFF (`.m4a`) WebAssembly encoder backed by `rusty_aac`.
//! Zero C/FFI dependencies; works identically in Chrome, Firefox and Safari (including older iOS).

mod mp4_mux;

use std::slice;

use rusty_aac::{audio_specific_config_bytes, AacEncoder, AacEncoderConfig};

/// Allocates a linear-memory buffer owned by the host until freed with `aac_wasm_free`.
#[no_mangle]
pub extern "C" fn aac_wasm_alloc(size: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(size.max(1));
    let ptr = buf.as_mut_ptr();
    std::mem::forget(buf);
    ptr
}

/// Frees a buffer returned by `aac_wasm_alloc` or `aac_wasm_encode_m4a`.
///
/// # Safety
/// `ptr` and `cap` must match a live allocation produced by this module.
#[no_mangle]
pub unsafe extern "C" fn aac_wasm_free(ptr: *mut u8, cap: usize) {
    if !ptr.is_null() {
        drop(Vec::from_raw_parts(ptr, 0, cap.max(1)));
    }
}

/// Encodes planar stereo `f32` PCM (`left_ptr`, `right_ptr`, `frames` samples each)
/// into a complete `.m4a` file buffer. Writes the output byte length to `*out_len_ptr`
/// and returns a pointer to the output buffer (free with `aac_wasm_free(ptr, len)`).
/// Returns null on error.
///
/// # Safety
/// Pointers must be valid for their declared lengths.
#[no_mangle]
pub unsafe extern "C" fn aac_wasm_encode_m4a(
    left_ptr: *const f32,
    right_ptr: *const f32,
    frames: usize,
    sample_rate: u32,
    bitrate_bps: u32,
    out_len_ptr: *mut usize,
) -> *mut u8 {
    if left_ptr.is_null() || right_ptr.is_null() || out_len_ptr.is_null() || frames == 0 {
        return std::ptr::null_mut();
    }
    let left = slice::from_raw_parts(left_ptr, frames);
    let right = slice::from_raw_parts(right_ptr, frames);

    let mut cfg = AacEncoderConfig::default();
    cfg.bitrate_bps = bitrate_bps.max(32_000);
    let mut encoder = AacEncoder::new(cfg);
    encoder.set_streaming(true);

    let mut packets: Vec<Vec<u8>> = Vec::new();
    let chunk_size = 16_384;
    let mut offset = 0;
    while offset < frames {
        let end = (offset + chunk_size).min(frames);
        let planes = [&left[offset..end], &right[offset..end]];
        if encoder.push_pcm_planar(&planes, sample_rate).is_err() {
            return std::ptr::null_mut();
        }
        while let Ok(pkt) = encoder.next_packet() {
            packets.push(pkt.data);
        }
        offset = end;
    }

    encoder.finish();
    while let Ok(pkt) = encoder.next_packet() {
        packets.push(pkt.data);
    }

    let asc = audio_specific_config_bytes(sample_rate, 2);
    let m4a = mp4_mux::mux_m4a(sample_rate, 2, bitrate_bps.max(32_000), &asc, &packets);
    let len = m4a.len();
    *out_len_ptr = len;
    let mut boxed = m4a;
    boxed.shrink_to_fit();
    let ptr = boxed.as_mut_ptr();
    std::mem::forget(boxed);
    ptr
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_stereo_sine_wave_to_valid_m4a() {
        let sample_rate = 48_000u32;
        let frames = 48_000usize; // 1 second
        let left: Vec<f32> = (0..frames)
            .map(|i| (2.0 * std::f32::consts::PI * 440.0 * (i as f32) / (sample_rate as f32)).sin() * 0.4)
            .collect();
        let right = left.clone();
        let mut out_len = 0usize;
        let ptr = unsafe {
            aac_wasm_encode_m4a(left.as_ptr(), right.as_ptr(), frames, sample_rate, 96_000, &mut out_len)
        };
        assert!(!ptr.is_null());
        assert!(out_len > 100);
        let bytes = unsafe { slice::from_raw_parts(ptr, out_len) }.to_vec();
        unsafe { aac_wasm_free(ptr, out_len) };
        assert_eq!(&bytes[4..8], b"ftyp");
        assert!(bytes.windows(4).any(|w| w == b"mp4a"));
        assert!(bytes.windows(4).any(|w| w == b"mdat"));
    }
}
