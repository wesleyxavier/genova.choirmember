//! Minimal ISO-BMFF (`.m4a`) muxer for stereo AAC-LC raw access units.
//! Produces `ftyp` + `moov` (with `mp4a`/`esds` + `stts`/`stsc`/`stsz`/`stco`) + `mdat`,
//! playable across Safari (including older iOS), Chrome and Firefox.

fn push_u32(out: &mut Vec<u8>, v: u32) {
    out.extend_from_slice(&v.to_be_bytes());
}

fn push_u16(out: &mut Vec<u8>, v: u16) {
    out.extend_from_slice(&v.to_be_bytes());
}

fn push_box(out: &mut Vec<u8>, tag: &[u8; 4], payload: &[u8]) {
    push_u32(out, (payload.len() + 8) as u32);
    out.extend_from_slice(tag);
    out.extend_from_slice(payload);
}

fn make_box(tag: &[u8; 4], payload: &[u8]) -> Vec<u8> {
    let mut b = Vec::with_capacity(payload.len() + 8);
    push_box(&mut b, tag, payload);
    b
}

fn make_full_box(tag: &[u8; 4], version: u8, flags: u32, payload: &[u8]) -> Vec<u8> {
    let mut body = Vec::with_capacity(payload.len() + 4);
    body.push(version);
    body.push(((flags >> 16) & 0xFF) as u8);
    body.push(((flags >> 8) & 0xFF) as u8);
    body.push((flags & 0xFF) as u8);
    body.extend_from_slice(payload);
    make_box(tag, &body)
}

fn push_desc(out: &mut Vec<u8>, tag: u8, payload: &[u8]) {
    out.push(tag);
    // 4-byte expandable length encoding (ISO 14496-1)
    let len = payload.len();
    out.push((((len >> 21) & 0x7F) | 0x80) as u8);
    out.push((((len >> 14) & 0x7F) | 0x80) as u8);
    out.push((((len >> 7) & 0x7F) | 0x80) as u8);
    out.push((len & 0x7F) as u8);
    out.extend_from_slice(payload);
}

fn build_esds(asc: &[u8], bitrate_bps: u32) -> Vec<u8> {
    let mut dec_spec = Vec::new();
    push_desc(&mut dec_spec, 0x05, asc);

    let mut dcd = Vec::with_capacity(13 + dec_spec.len());
    dcd.push(0x40); // objectTypeIndication: Audio ISO/IEC 14496-3
    dcd.push(0x15); // streamType: audio (5 << 2) | 1
    dcd.extend_from_slice(&[0x00, 0x00, 0x00]); // bufferSizeDB
    push_u32(&mut dcd, bitrate_bps); // maxBitrate
    push_u32(&mut dcd, bitrate_bps); // avgBitrate
    dcd.extend_from_slice(&dec_spec);

    let mut sl_cfg = Vec::new();
    push_desc(&mut sl_cfg, 0x06, &[0x02]); // predefined MP4

    let mut es = Vec::new();
    push_u16(&mut es, 1); // ES_ID
    es.push(0); // flags
    push_desc(&mut es, 0x04, &dcd);
    es.extend_from_slice(&sl_cfg);

    let mut es_desc = Vec::new();
    push_desc(&mut es_desc, 0x03, &es);
    make_full_box(b"esds", 0, 0, &es_desc)
}

fn build_moov(
    sample_rate: u32,
    channels: u16,
    bitrate_bps: u32,
    asc: &[u8],
    sizes: &[u32],
    chunk_offset: u32,
) -> Vec<u8> {
    let frame_samples = 1024u32;
    let total_samples = (sizes.len() as u64) * (frame_samples as u64);
    let total_samples_u32 = total_samples.min(u32::MAX as u64) as u32;

    // mvhd
    let mut mvhd_body = Vec::with_capacity(96);
    push_u32(&mut mvhd_body, 0); // creation_time
    push_u32(&mut mvhd_body, 0); // modification_time
    push_u32(&mut mvhd_body, sample_rate); // timescale
    push_u32(&mut mvhd_body, total_samples_u32); // duration
    push_u32(&mut mvhd_body, 0x0001_0000); // rate 1.0
    push_u16(&mut mvhd_body, 0x0100); // volume 1.0
    mvhd_body.extend_from_slice(&[0u8; 10]); // reserved
    // unity matrix
    for v in [0x0001_0000u32, 0, 0, 0, 0x0001_0000, 0, 0, 0, 0x4000_0000] {
        push_u32(&mut mvhd_body, v);
    }
    mvhd_body.extend_from_slice(&[0u8; 24]); // pre_defined
    push_u32(&mut mvhd_body, 2); // next_track_ID
    let mvhd = make_full_box(b"mvhd", 0, 0, &mvhd_body);

    // tkhd (flags = 3: enabled | in_movie)
    let mut tkhd_body = Vec::with_capacity(80);
    push_u32(&mut tkhd_body, 0); // creation_time
    push_u32(&mut tkhd_body, 0); // modification_time
    push_u32(&mut tkhd_body, 1); // track_ID
    push_u32(&mut tkhd_body, 0); // reserved
    push_u32(&mut tkhd_body, total_samples_u32); // duration
    tkhd_body.extend_from_slice(&[0u8; 8]); // reserved
    push_u16(&mut tkhd_body, 0); // layer
    push_u16(&mut tkhd_body, 0); // alternate_group
    push_u16(&mut tkhd_body, 0x0100); // volume 1.0
    push_u16(&mut tkhd_body, 0); // reserved
    for v in [0x0001_0000u32, 0, 0, 0, 0x0001_0000, 0, 0, 0, 0x4000_0000] {
        push_u32(&mut tkhd_body, v);
    }
    push_u32(&mut tkhd_body, 0); // width
    push_u32(&mut tkhd_body, 0); // height
    let tkhd = make_full_box(b"tkhd", 0, 3, &tkhd_body);

    // mdhd
    let mut mdhd_body = Vec::with_capacity(20);
    push_u32(&mut mdhd_body, 0); // creation_time
    push_u32(&mut mdhd_body, 0); // modification_time
    push_u32(&mut mdhd_body, sample_rate); // timescale
    push_u32(&mut mdhd_body, total_samples_u32); // duration
    push_u16(&mut mdhd_body, 0x55C4); // language: 'und'
    push_u16(&mut mdhd_body, 0); // pre_defined
    let mdhd = make_full_box(b"mdhd", 0, 0, &mdhd_body);

    // hdlr
    let mut hdlr_body = Vec::with_capacity(25);
    push_u32(&mut hdlr_body, 0); // pre_defined
    hdlr_body.extend_from_slice(b"soun");
    hdlr_body.extend_from_slice(&[0u8; 12]); // reserved
    hdlr_body.extend_from_slice(b"SoundHandler\0");
    let hdlr = make_full_box(b"hdlr", 0, 0, &hdlr_body);

    // smhd
    let smhd = make_full_box(b"smhd", 0, 0, &[0u8; 4]);

    // dinf / dref / url
    let url = make_full_box(b"url ", 0, 1, &[]);
    let mut dref_body = Vec::with_capacity(4 + url.len());
    push_u32(&mut dref_body, 1);
    dref_body.extend_from_slice(&url);
    let dinf = make_box(b"dinf", &make_full_box(b"dref", 0, 0, &dref_body));

    // stsd / mp4a / esds
    let esds = build_esds(asc, bitrate_bps);
    let mut mp4a_body = Vec::with_capacity(28 + esds.len());
    mp4a_body.extend_from_slice(&[0u8; 6]); // reserved
    push_u16(&mut mp4a_body, 1); // data_reference_index
    mp4a_body.extend_from_slice(&[0u8; 8]); // reserved
    push_u16(&mut mp4a_body, channels); // channelcount
    push_u16(&mut mp4a_body, 16); // samplesize
    push_u16(&mut mp4a_body, 0); // pre_defined
    push_u16(&mut mp4a_body, 0); // reserved
    push_u32(&mut mp4a_body, sample_rate << 16); // 16.16 fixed-point
    mp4a_body.extend_from_slice(&esds);
    let mp4a = make_box(b"mp4a", &mp4a_body);
    let mut stsd_body = Vec::with_capacity(4 + mp4a.len());
    push_u32(&mut stsd_body, 1);
    stsd_body.extend_from_slice(&mp4a);
    let stsd = make_full_box(b"stsd", 0, 0, &stsd_body);

    // stts (all frames 1024 samples)
    let mut stts_body = Vec::with_capacity(12);
    push_u32(&mut stts_body, 1);
    push_u32(&mut stts_body, sizes.len() as u32);
    push_u32(&mut stts_body, frame_samples);
    let stts = make_full_box(b"stts", 0, 0, &stts_body);

    // stsc (single chunk containing all samples)
    let mut stsc_body = Vec::with_capacity(16);
    push_u32(&mut stsc_body, 1);
    push_u32(&mut stsc_body, 1);
    push_u32(&mut stsc_body, sizes.len() as u32);
    push_u32(&mut stsc_body, 1);
    let stsc = make_full_box(b"stsc", 0, 0, &stsc_body);

    // stsz
    let mut stsz_body = Vec::with_capacity(8 + sizes.len() * 4);
    push_u32(&mut stsz_body, 0); // sample_size (variable)
    push_u32(&mut stsz_body, sizes.len() as u32);
    for &s in sizes {
        push_u32(&mut stsz_body, s);
    }
    let stsz = make_full_box(b"stsz", 0, 0, &stsz_body);

    // stco
    let mut stco_body = Vec::with_capacity(8);
    push_u32(&mut stco_body, 1);
    push_u32(&mut stco_body, chunk_offset);
    let stco = make_full_box(b"stco", 0, 0, &stco_body);

    let mut stbl_body = Vec::new();
    stbl_body.extend_from_slice(&stsd);
    stbl_body.extend_from_slice(&stts);
    stbl_body.extend_from_slice(&stsc);
    stbl_body.extend_from_slice(&stsz);
    stbl_body.extend_from_slice(&stco);
    let stbl = make_box(b"stbl", &stbl_body);

    let mut minf_body = Vec::new();
    minf_body.extend_from_slice(&smhd);
    minf_body.extend_from_slice(&dinf);
    minf_body.extend_from_slice(&stbl);
    let minf = make_box(b"minf", &minf_body);

    let mut mdia_body = Vec::new();
    mdia_body.extend_from_slice(&mdhd);
    mdia_body.extend_from_slice(&hdlr);
    mdia_body.extend_from_slice(&minf);
    let mdia = make_box(b"mdia", &mdia_body);

    let mut trak_body = Vec::new();
    trak_body.extend_from_slice(&tkhd);
    trak_body.extend_from_slice(&mdia);
    let trak = make_box(b"trak", &trak_body);

    let mut moov_body = Vec::new();
    moov_body.extend_from_slice(&mvhd);
    moov_body.extend_from_slice(&trak);
    make_box(b"moov", &moov_body)
}

/// Wraps raw AAC-LC access units into a valid ISO-BMFF `.m4a` file.
pub fn mux_m4a(
    sample_rate: u32,
    channels: u16,
    bitrate_bps: u32,
    asc: &[u8],
    packets: &[Vec<u8>],
) -> Vec<u8> {
    let mut ftyp_body = Vec::with_capacity(20);
    ftyp_body.extend_from_slice(b"M4A ");
    push_u32(&mut ftyp_body, 0);
    ftyp_body.extend_from_slice(b"M4A ");
    ftyp_body.extend_from_slice(b"mp42");
    ftyp_body.extend_from_slice(b"isom");
    let ftyp = make_box(b"ftyp", &ftyp_body);

    let sizes: Vec<u32> = packets.iter().map(|p| p.len() as u32).collect();
    let mdat_payload_len: usize = packets.iter().map(Vec::len).sum();

    // First pass computes exact `moov` size so `stco` points directly at mdat payload.
    let placeholder_moov = build_moov(sample_rate, channels, bitrate_bps, asc, &sizes, 0);
    let chunk_offset = (ftyp.len() + placeholder_moov.len() + 8) as u32;
    let moov = build_moov(sample_rate, channels, bitrate_bps, asc, &sizes, chunk_offset);

    let mut out = Vec::with_capacity(ftyp.len() + moov.len() + 8 + mdat_payload_len);
    out.extend_from_slice(&ftyp);
    out.extend_from_slice(&moov);
    push_u32(&mut out, (mdat_payload_len + 8) as u32);
    out.extend_from_slice(b"mdat");
    for pkt in packets {
        out.extend_from_slice(pkt);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mux_m4a_produces_valid_box_layout_and_stco_offset() {
        let asc = [0x11u8, 0x90]; // 48 kHz stereo AAC-LC
        let packets = vec![vec![1u8, 2, 3, 4], vec![5u8, 6, 7]];
        let m4a = mux_m4a(48_000, 2, 96_000, &asc, &packets);
        assert_eq!(&m4a[4..8], b"ftyp");
        assert!(m4a.windows(4).any(|w| w == b"moov"));
        assert!(m4a.windows(4).any(|w| w == b"mp4a"));
        assert!(m4a.windows(4).any(|w| w == b"esds"));
        assert!(m4a.windows(4).any(|w| w == b"mdat"));
        let mdat_pos = m4a.windows(4).position(|w| w == b"mdat").unwrap();
        assert_eq!(&m4a[mdat_pos + 4..mdat_pos + 11], &[1, 2, 3, 4, 5, 6, 7]);
    }
}
