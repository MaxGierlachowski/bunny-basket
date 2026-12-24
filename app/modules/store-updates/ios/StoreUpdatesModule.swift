import ExpoModulesCore

/// Facts about this installation. What they mean and when to ask is decided in src/lib/updates.ts.
public class StoreUpdatesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StoreUpdates")

    Function("install") { () -> [String: Any] in
      #if targetEnvironment(simulator)
      let simulator = true
      #else
      let simulator = false
      #endif
      return [
        "simulator": simulator,
        // Only builds from Xcode or for registered devices carry a profile, never TestFlight or the App Store.
        "profile": Bundle.main.path(forResource: "embedded", ofType: "mobileprovision") != nil,
        // "sandboxReceipt" in TestFlight, "receipt" from the App Store. Only the name is read, so nothing asks for a login.
        "receipt": Bundle.main.appStoreReceiptURL?.lastPathComponent ?? ""
      ]
    }
  }
}
