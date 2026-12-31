import { shortText, textResponse } from "../../lib/text-version.mjs";

export const dynamic = "force-static";

export const GET = () => textResponse(shortText());
