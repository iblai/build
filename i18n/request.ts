import { getRequestConfig } from "next-intl/server";
import messages from "../messages/en.json";
import { LOCALE } from "./config";

/** next-intl request config: English only (constitution VIII), read from no cookie or URL. */
export default getRequestConfig(async () => ({ locale: LOCALE, messages }));
