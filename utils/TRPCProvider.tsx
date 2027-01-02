"use client";

import type { AppRouter } from "@/app/api/[trpc]/route";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createTRPCClient,
	httpBatchLink,
	httpSubscriptionLink,
	loggerLink,
	routerType,
	splitLink,
} from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import { useState } from "react";
import SuperJSON from "superjson";

function makeTRPCClient() {
	return createTRPCClient({
		router: routerType<AppRouter>(),
		links: [
			loggerLink(),
			splitLink({
				condition: (op) => op.type === "subscription",
				true: httpSubscriptionLink({
					transformer: SuperJSON,
					url: "/api",
				}),
				false: httpBatchLink({
					transformer: SuperJSON,
					url: "/api",
				}),
			}),
		],
	});
}

const { TRPCProvider, useTRPC } = createTRPCContext({ client: makeTRPCClient });
export { useTRPC };

export function TRPCReactProvider(
	props: Readonly<{
		children: React.ReactNode;
	}>
) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						refetchOnMount: false,
						refetchOnReconnect: false,
						refetchOnWindowFocus: false,
						retry: false,
					},
				},
			})
	);
	const [trpcClient] = useState(makeTRPCClient);

	return (
		<QueryClientProvider client={queryClient}>
			<TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
				{props.children}
			</TRPCProvider>
		</QueryClientProvider>
	);
}
