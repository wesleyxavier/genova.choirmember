use serde::{Deserialize, Serialize};
use serde_json::Number;

use super::lenient_vec;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChoirVoice {
    pub id: String,
    pub name: String,
    pub abbr: String,
    #[serde(default, deserialize_with = "lenient_vec")]
    pub aliases: Vec<String>,
    pub order: Number,
    pub active: bool,
}

/// Choir profile. The stored document also carries `choirId` (equal to `id`);
/// the adapter writes it and the API never returns it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Choir {
    pub id: String,
    #[serde(default)]
    pub slug: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub church: String,
    #[serde(default)]
    pub conductor_note: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub regente_name: Option<String>,
    #[serde(default, deserialize_with = "lenient_vec")]
    pub voices: Vec<ChoirVoice>,
}

fn voice(id: &str, name: &str, abbr: &str, aliases: &[&str], order: u32) -> ChoirVoice {
    ChoirVoice {
        id: id.into(),
        name: name.into(),
        abbr: abbr.into(),
        aliases: aliases.iter().map(|a| a.to_string()).collect(),
        order: Number::from(order),
        active: true,
    }
}

pub fn default_voices() -> Vec<ChoirVoice> {
    vec![
        voice("soprano", "Soprano", "S", &["soprano", "s"], 1),
        voice("contralto", "Contralto", "C", &["contralto", "alto", "c"], 2),
        voice("tenor", "Tenor", "T", &["tenor", "t"], 3),
        voice("baixo", "Baixo", "B", &["baixo", "bass", "b"], 4),
    ]
}

impl Choir {
    pub fn new_default(id: &str) -> Self {
        Self {
            id: id.to_string(),
            slug: id.to_string(),
            name: "Coral".into(),
            church: String::new(),
            conductor_note: None,
            regente_name: Some(String::new()),
            voices: default_voices(),
        }
    }

    /// A stored choir without voices answers with the default voices.
    pub fn with_voices_filled(mut self) -> Self {
        if self.voices.is_empty() {
            self.voices = default_voices();
        }
        self
    }
}

/// Partial update of the profile. `None` keeps the stored value.
#[derive(Debug, Clone, Default)]
pub struct ChoirPatch {
    pub name: Option<String>,
    pub church: Option<String>,
    pub regente_name: Option<String>,
    /// `Some(None)` clears the note.
    pub conductor_note: Option<Option<String>>,
    pub voices: Option<Vec<ChoirVoice>>,
}

/// Merges the patch. An empty `voices` list keeps the stored voices, like the
/// legacy `save`.
pub fn apply_patch(current: &Choir, patch: ChoirPatch) -> Choir {
    let voices = match patch.voices {
        Some(list) if !list.is_empty() => list,
        _ => current.voices.clone(),
    };
    Choir {
        id: current.id.clone(),
        slug: current.slug.clone(),
        name: patch.name.unwrap_or_else(|| current.name.clone()),
        church: patch.church.unwrap_or_else(|| current.church.clone()),
        conductor_note: patch.conductor_note.unwrap_or_else(|| current.conductor_note.clone()),
        regente_name: patch.regente_name.or_else(|| current.regente_name.clone()),
        voices,
    }
}

/// Ids present in `current` and missing in `next`.
pub fn removed_voice_ids(current: &[ChoirVoice], next: &[ChoirVoice]) -> Vec<String> {
    current
        .iter()
        .filter(|old| !next.iter().any(|new| new.id == old.id))
        .map(|old| old.id.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_choir_has_four_active_voices() {
        let choir = Choir::new_default("default");
        assert_eq!(choir.name, "Coral");
        assert_eq!(choir.voices.len(), 4);
        assert!(choir.voices.iter().all(|v| v.active));
        assert_eq!(choir.voices[3].id, "baixo");
        assert_eq!(choir.slug, "default");
    }

    #[test]
    fn patch_keeps_untouched_fields() {
        let current = Choir::new_default("default");
        let next = apply_patch(&current, ChoirPatch { name: Some("Coral IPB".into()), ..Default::default() });
        assert_eq!(next.name, "Coral IPB");
        assert_eq!(next.church, "");
        assert_eq!(next.voices, current.voices);
    }

    #[test]
    fn patch_can_clear_the_conductor_note() {
        let mut current = Choir::new_default("default");
        current.conductor_note = Some("hello".into());
        let next = apply_patch(&current, ChoirPatch { conductor_note: Some(None), ..Default::default() });
        assert_eq!(next.conductor_note, None);
        let same = apply_patch(&current, ChoirPatch::default());
        assert_eq!(same.conductor_note.as_deref(), Some("hello"));
    }

    #[test]
    fn empty_voice_list_keeps_stored_voices() {
        let current = Choir::new_default("default");
        let next = apply_patch(&current, ChoirPatch { voices: Some(vec![]), ..Default::default() });
        assert_eq!(next.voices.len(), 4);
    }

    #[test]
    fn removed_voices_are_detected() {
        let current = default_voices();
        let next: Vec<ChoirVoice> = current.iter().filter(|v| v.id != "tenor").cloned().collect();
        assert_eq!(removed_voice_ids(&current, &next), vec!["tenor".to_string()]);
        assert!(removed_voice_ids(&current, &current).is_empty());
    }

    #[test]
    fn json_shape_matches_legacy() {
        let json = serde_json::to_value(Choir::new_default("default")).unwrap();
        assert_eq!(json["conductorNote"], serde_json::Value::Null);
        assert_eq!(json["regenteName"], "");
        assert_eq!(json["voices"][0]["abbr"], "S");
        assert!(json.get("choirId").is_none());
    }
}
