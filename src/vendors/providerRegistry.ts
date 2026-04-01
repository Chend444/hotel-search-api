import type { VendorProvider } from "./VendorProvider.js";
import { MockVendorProvider } from "./mock/MockVendorProvider.js";
import { MockVendorProvider2 } from "./mock/MockVendorProvider2.js";
import { loadConfig } from "../config.js";

const config = loadConfig();
const defaultProviders: VendorProvider[] = [
  new MockVendorProvider({ timeoutMs: config.vendorTimeoutMs }),
  new MockVendorProvider2({ timeoutMs: config.vendorTimeoutMs })
];

export function getDefaultProviders(): VendorProvider[] {
  return defaultProviders;
}

