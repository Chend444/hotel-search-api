import { MockVendorProvider } from "./MockVendorProvider.js";

/**
 * Second mock vendor for multi-vendor testing.
 * Uses the same upstream endpoint, different id.
 */
export class MockVendorProvider2 extends MockVendorProvider {
  public override readonly id = "mockVendor2";
}

