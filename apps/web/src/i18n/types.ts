export type Locale = "pt-BR" | "en-US" | "es-ES";

export interface Translations {
  common: {
    appName: string;
    loading: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    close: string;
    search: string;
    conductor: string;
    chorister: string;
    switchRole: string;
    noAudio: string;
    pdf: string;
    audio: string;
    open: string;
  };
  nav: {
    home: string;
    repertoire: string;
    manage: string;
  };
  home: {
    greeting: string;
    conductorNoteTitle: string;
    noConductorNote: string;
    currentPresentation: string;
    noPresentation: string;
    songsReady: string;
    needsAttention: string;
    allReady: string;
    recentSongs: string;
    viewAllRepertoire: string;
    trainNow: string;
  };
  repertoire: {
    title: string;
    searchPlaceholder: string;
    allPresentations: string;
    emptyTitle: string;
    emptyDescription: string;
    badgeNew: string;
    badgeUpdated: string;
    statusReady: string;
    statusNoPdf: string;
    statusNoAudio: string;
    statusDraft: string;
  };
  manage: {
    title: string;
    conductorOnly: string;
    conductorOnlyDescription: string;
    newPresentation: string;
    newSong: string;
    presentationName: string;
    presentationStatus: string;
    statusCurrent: string;
    statusPast: string;
    songTitle: string;
    songNote: string;
    songPresentation: string;
    published: string;
    uploadPdf: string;
    uploadAudio: string;
    audioLabel: string;
    deleteSong: string;
    confirmDeleteSong: string;
    feedbackPresentationSaved: string;
    feedbackSongSaved: string;
    feedbackFileUploaded: string;
    feedbackSongDeleted: string;
    feedbackError: string;
  };
  audioLabels: {
    Full: string;
    Instrumental: string;
    Soprano: string;
    Alto: string;
    Tenor: string;
    Bass: string;
  };
  storage: {
    noProviderWarning: string;
    autoSelectedLabel: string;
    selectorLabel: string;
  };
}
