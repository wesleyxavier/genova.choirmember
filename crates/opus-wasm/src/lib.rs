use std::alloc::{alloc, dealloc, Layout};
use std::ffi::c_void;

pub const OPUS_APPLICATION_AUDIO: i32 = 2049;

extern "C" {
    fn opus_encoder_create(
        fs: i32,
        channels: i32,
        application: i32,
        error: *mut i32,
    ) -> *mut c_void;
    fn opus_encode(
        st: *mut c_void,
        pcm: *const i16,
        frame_size: i32,
        data: *mut u8,
        max_data_bytes: i32,
    ) -> i32;
    fn opus_wasm_set_bitrate_c(st: *mut c_void, bitrate_bps: i32) -> i32;
    fn opus_encoder_destroy(st: *mut c_void);
    fn opus_get_version_string() -> *const u8;
}

/// Allocates a buffer of `size` bytes in WebAssembly linear memory.
#[no_mangle]
pub extern "C" fn opus_wasm_alloc(size: usize) -> *mut u8 {
    if size == 0 {
        return std::ptr::null_mut();
    }
    let Ok(layout) = Layout::from_size_align(size, 8) else {
        return std::ptr::null_mut();
    };
    unsafe { alloc(layout) }
}

/// Frees a buffer previously allocated by `opus_wasm_alloc`.
#[no_mangle]
pub extern "C" fn opus_wasm_free(ptr: *mut u8, size: usize) {
    if ptr.is_null() || size == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(size, 8) {
        unsafe { dealloc(ptr, layout) };
    }
}

/// Creates a new libopus encoder instance. Returns null on failure.
#[no_mangle]
pub extern "C" fn opus_wasm_encoder_create(
    sample_rate: i32,
    channels: i32,
    application: i32,
) -> *mut c_void {
    let mut err: i32 = 0;
    let app = if application == 0 {
        OPUS_APPLICATION_AUDIO
    } else {
        application
    };
    let enc = unsafe { opus_encoder_create(sample_rate, channels, app, &mut err) };
    if err != 0 {
        return std::ptr::null_mut();
    }
    enc
}

/// Encodes one PCM16 frame into an Opus packet. Returns encoded byte length or negative error code.
#[no_mangle]
pub extern "C" fn opus_wasm_encode(
    encoder: *mut c_void,
    pcm_ptr: *const i16,
    frame_size: i32,
    out_ptr: *mut u8,
    max_out_bytes: i32,
) -> i32 {
    if encoder.is_null() || pcm_ptr.is_null() || out_ptr.is_null() {
        return -1;
    }
    unsafe { opus_encode(encoder, pcm_ptr, frame_size, out_ptr, max_out_bytes) }
}

/// Configures target bitrate in bits per second via libopus `OPUS_SET_BITRATE`.
#[no_mangle]
pub extern "C" fn opus_wasm_set_bitrate(encoder: *mut c_void, bitrate_bps: i32) -> i32 {
    if encoder.is_null() || bitrate_bps <= 0 {
        return -1;
    }
    unsafe { opus_wasm_set_bitrate_c(encoder, bitrate_bps) }
}

/// Destroys a libopus encoder instance.
#[no_mangle]
pub extern "C" fn opus_wasm_encoder_destroy(encoder: *mut c_void) {
    if !encoder.is_null() {
        unsafe { opus_encoder_destroy(encoder) };
    }
}

/// Returns a pointer to the null-terminated libopus version string.
#[no_mangle]
pub extern "C" fn opus_wasm_version_ptr() -> *const u8 {
    unsafe { opus_get_version_string() }
}
