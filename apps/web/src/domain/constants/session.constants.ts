/** Window event that asks the app to open the login dialog after a 401. */
export const OPEN_PIN_MODAL_EVENT = "choirmember-open-pin-modal";

/** Window event fired whenever the client session state changes. */
export const SESSION_CHANGE_EVENT = "choirmember-session-change";

/** After this time without a successful validation, the web app locks and logs out. */
export const SESSION_PENDING_LOGOUT_AFTER_MS = 2 * 60 * 60 * 1000;

/** The screen sends at most one user action to the session worker in this window. */
export const SESSION_USER_ACTION_THROTTLE_MS = 30 * 1000;

export const DEVICE_ID_STORAGE_KEY = "choirmember_device_id_v1";
export const SESSION_SNAPSHOT_STORAGE_KEY = "choirmember_session_snapshot_v1";

/** Query parameter that tells the login screen the session ended. */
export const SESSION_EXPIRED_QUERY_PARAM = "expired";
