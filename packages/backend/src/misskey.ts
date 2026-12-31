// SPDX-FileCopyrightText: 2026 Secineralyr
// SPDX-License-Identifier: AGPL-3.0-or-later

import { env } from 'cloudflare:workers';
import { createHostToOrigin } from '@midnight-network/shared/url';
import type { Endpoints } from 'misskey-js';
import { APIClient as MkAPIClient, type SwitchCaseResponseType } from 'misskey-js/api.js';
import { createRetryTask } from './util';

interface APIClient {
	request<E extends keyof Endpoints, P extends Endpoints[E]['req']>(
		endpoint: E,
		params: P,
		credential?: string | null,
	): Promise<SwitchCaseResponseType<E, P>>;
}

export function createRetryMisskeyApiClientFetcher() {
	const client: APIClient = new MkAPIClient({
		origin: createHostToOrigin(env.MK_HOST),
		credential: env.API_TOKEN,
	});

	return async <E extends keyof Endpoints, P extends Endpoints[E]['req']>(
		e: E,
		p: P,
	): Promise<SwitchCaseResponseType<E, P>> =>
		createRetryTask(async () => {
			try {
				return await client.request(e, p);
			} catch (error) {
				// NOTE: misskey-jsはAPIエラーをErrorではないオブジェクトでrejectし、p-retryで内容が失われるため、ここで出力する
				if (!(error instanceof Error)) {
					console.error(`misskey api error: [ endpoint = ${e} ] ${JSON.stringify(error)}`);
				}
				throw error;
			}
		});
}
