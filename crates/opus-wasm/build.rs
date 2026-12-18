use std::env;
use std::fs;
use std::path::{Path, PathBuf};

fn collect_c_files(dir: &Path, exclude: &[&str], out: &mut Vec<PathBuf>) {
    let entries = fs::read_dir(dir).unwrap_or_else(|e| {
        panic!("Failed to read directory {}: {}", dir.display(), e);
    });
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("c") {
            let name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
            if !exclude.contains(&name) {
                out.push(path);
            }
        }
    }
}

fn main() {
    println!("cargo:rerun-if-env-changed=OPUS_SRC_DIR");

    let opus_dir = PathBuf::from(
        env::var("OPUS_SRC_DIR").expect("OPUS_SRC_DIR must point to extracted libopus source"),
    );

    let mut c_files = Vec::new();

    collect_c_files(
        &opus_dir.join("celt"),
        &["opus_custom_demo.c", "celt_demo.c"],
        &mut c_files,
    );
    collect_c_files(&opus_dir.join("silk"), &[], &mut c_files);
    collect_c_files(&opus_dir.join("silk/float"), &[], &mut c_files);
    collect_c_files(
        &opus_dir.join("src"),
        &[
            "opus_demo.c",
            "repacketizer_demo.c",
            "opus_compare.c",
            "mlp_train.c",
        ],
        &mut c_files,
    );

    let mut build = cc::Build::new();
    build
        .include(&opus_dir)
        .include(opus_dir.join("include"))
        .include(opus_dir.join("celt"))
        .include(opus_dir.join("silk"))
        .include(opus_dir.join("silk/float"))
        .define("OPUS_BUILD", None)
        .define("VAR_ARRAYS", None)
        .define("HAVE_STDINT_H", None)
        .define("HAVE_STDLIB_H", None)
        .define("HAVE_STRING_H", None)
        .define("HAVE_LRINTF", None)
        .define("HAVE_LRINT", None)
        .flag("-O2")
        .flag("-Wno-unused-parameter")
        .flag("-Wno-sign-compare")
        .flag("-Wno-unused-variable");

    if let Ok(sysroot) = env::var("WASI_SYSROOT") {
        build.flag(format!("--sysroot={}", sysroot));
        build.flag("-isystem");
        build.flag(format!("{}/include/wasm32-wasi", sysroot));
    }

    for file in &c_files {
        build.file(file);
    }
    build.file("src/opus_ctl.c");

    build.compile("opus");

    if let Ok(sysroot) = env::var("WASI_SYSROOT") {
        println!(
            "cargo:rustc-link-search=native={}/lib/wasm32-wasi",
            sysroot
        );
        println!("cargo:rustc-link-lib=static=c");
        println!("cargo:rustc-link-lib=static=m");
    }
}
