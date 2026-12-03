import { checkIfResponseIsOk } from "db-vendo-client/lib/request.js";
import { fetch, type RequestInit } from "wreq-js";

/**
 * Deutsche Bahn's APIs sit behind Akamai bot protection, which rejects
 * requests based on the client's TLS/HTTP2 fingerprint (HTTP 403/452 with
 * `OPS_BLOCKED`), no matter which headers or IP address are used.
 * Node's built-in fetch is rejected, so all requests to DB go through
 * wreq-js, which reproduces the handshake of a real browser.
 *
 * As of 2026-12, only the Safari profiles get journey searches through;
 * the Chrome and Firefox profiles are blocked on `angebote/fahrplan`.
 * Requests without an Accept-Language header are blocked as well, since
 * Safari always sends one.
 * See https://github.com/BetterBahn/betterbahn/issues/225
 */
const browser = "safari_26.4";

export type BahnRequestInit = Omit<RequestInit, "headers"> & {
	headers?: Record<string, string>;
};

export const bahnFetch = (url: string, init: BahnRequestInit = {}) =>
	fetch(url, {
		...init,
		browser,
		headers: { "Accept-Language": "de", ...init.headers },
	});

interface VendoRequestContext {
	profile: {
		defaultLanguage?: string;
		transformReqBody: (ctx: VendoRequestContext, body: unknown) => unknown;
	};
	opt: { language?: string };
}

interface VendoRequestData {
	endpoint: string;
	path?: string;
	method: string;
	query?: Record<string, unknown>;
	headers?: Record<string, string>;
	body?: unknown;
}

const toSearchParams = (query: Record<string, unknown>) => {
	const params = new URLSearchParams();

	for (const [key, value] of Object.entries(query)) {
		if (Array.isArray(value)) {
			for (const item of value) {
				params.append(`${key}[]`, String(item));
			}
		} else if (value !== undefined) {
			params.append(key, String(value));
		}
	}

	return params;
};

/**
 * Replaces db-vendo-client's built-in request function, which always uses
 * Node's fetch, so that the client's requests go through `bahnFetch` too.
 * Follows db-vendo-client/lib/request.js, except that the user agent passed
 * to `createClient` is not sent: wreq-js sends Safari's, which has to match
 * the TLS fingerprint.
 */
export const vendoRequest = async (
	ctx: VendoRequestContext,
	_userAgent: string,
	req: VendoRequestData
) => {
	const { profile, opt } = ctx;

	let url = req.endpoint + (req.path ?? "");
	if (req.query) {
		url += `?${toSearchParams(req.query)}`;
	}

	const response = await bahnFetch(url, {
		method: req.method.toUpperCase(),
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json",
			"Accept-Language": opt.language || profile.defaultLanguage || "en",
			...req.headers,
		},
		body:
			req.body === undefined
				? undefined
				: JSON.stringify(profile.transformReqBody(ctx, req.body)),
	});

	if (!response.ok) {
		throw new Error(`${response.status} ${response.statusText}: ${url}`);
	}

	const body = await response.json();
	checkIfResponseIsOk({ body, errProps: { url } });

	return { res: body, common: {} };
};
