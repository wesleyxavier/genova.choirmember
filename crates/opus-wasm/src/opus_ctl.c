#include "opus.h"
#include <stdint.h>

int opus_wasm_set_bitrate_c(void *st, int32_t bitrate_bps) {
    if (!st) {
        return OPUS_BAD_ARG;
    }
    return opus_encoder_ctl((OpusEncoder *)st, OPUS_SET_BITRATE((opus_int32)bitrate_bps));
}
