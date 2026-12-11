import type { Provider } from "../types";
import { alpineProvider } from "./alpine";
import { archProvider } from "./arch";
import { debianProvider } from "./debian";
import { fedoraProvider } from "./fedora";
import { freebsdProvider } from "./freebsd";
import { mintProvider } from "./mint";
import { openbsdProvider } from "./openbsd";
import { rockyProvider } from "./rocky";
import { ubuntuProvider } from "./ubuntu";
import { windowsProvider } from "./windows";
import { windowsLegacyProvider } from "./windows-legacy";

export const providers: Provider[] = [
  windowsProvider,
  windowsLegacyProvider,
  ubuntuProvider,
  debianProvider,
  fedoraProvider,
  archProvider,
  alpineProvider,
  rockyProvider,
  mintProvider,
  freebsdProvider,
  openbsdProvider,
];

export function getProvider(id: string): Provider | undefined {
  return providers.find((provider) => provider.id === id);
}
