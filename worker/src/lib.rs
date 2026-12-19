use wasm_bindgen::prelude::*;

/// Normalizes mono/interleaved f32 PCM samples to [-0.95, 0.95] peak range.
#[wasm_bindgen]
pub fn normalize_audio_pcm(samples: &mut [f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }

    let mut max_abs: f32 = 0.0;
    for &s in samples.iter() {
        let abs = s.abs();
        if abs > max_abs {
            max_abs = abs;
        }
    }

    if max_abs <= 0.0001 {
        return 0.0;
    }

    let gain = 0.95 / max_abs;
    for s in samples.iter_mut() {
        *s *= gain;
    }

    gain
}
