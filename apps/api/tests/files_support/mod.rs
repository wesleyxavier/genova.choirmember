#![allow(dead_code)]

pub struct Part {
    pub name: &'static str,
    pub filename: Option<&'static str>,
    pub content_type: Option<&'static str>,
    pub data: Vec<u8>,
}

pub fn text(name: &'static str, value: &str) -> Part {
    Part { name, filename: None, content_type: None, data: value.as_bytes().to_vec() }
}

pub fn file(filename: &'static str, content_type: &'static str, data: Vec<u8>) -> Part {
    Part { name: "file", filename: Some(filename), content_type: Some(content_type), data }
}

pub fn pdf_parts(name: &'static str, data: Vec<u8>) -> Vec<Part> {
    vec![text("type", "pdf"), text("label", "PDF"), file(name, "application/pdf", data)]
}

pub fn multipart_body(parts: &[Part]) -> (String, Vec<u8>) {
    let boundary = "----coral-test-boundary-7MA4YWxkTrZu0gW";
    let mut body = Vec::new();
    for part in parts {
        body.extend_from_slice(format!("--{boundary}\r\n").as_bytes());
        let mut disposition = format!("Content-Disposition: form-data; name=\"{}\"", part.name);
        if let Some(filename) = part.filename {
            disposition.push_str(&format!("; filename=\"{filename}\""));
        }
        body.extend_from_slice(disposition.as_bytes());
        body.extend_from_slice(b"\r\n");
        if let Some(ct) = part.content_type {
            body.extend_from_slice(format!("Content-Type: {ct}\r\n").as_bytes());
        }
        body.extend_from_slice(b"\r\n");
        body.extend_from_slice(&part.data);
        body.extend_from_slice(b"\r\n");
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    (format!("multipart/form-data; boundary={boundary}"), body)
}

pub fn sample(len: usize) -> Vec<u8> {
    (0..len).map(|i| (i % 251) as u8).collect()
}

