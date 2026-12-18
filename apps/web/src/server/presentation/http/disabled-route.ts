import { NextResponse } from "next/server";

/**
 * Google Drive and Dropbox are out of Stage 1. Their routes answer 404 without
 * touching any provider; the gateway code stays for a future stage.
 */
export function disabledRoute(): NextResponse {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
