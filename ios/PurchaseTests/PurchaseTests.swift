import StoreKit
import StoreKitTest
import WebKit
import XCTest

/// Apple's local purchase tests, inside the running app: the real plugin and the real game, with no Apple account.
final class PurchaseTests: XCTestCase {
    @MainActor
    func testPurchases() async throws {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Products", withExtension: "storekit"))
        let session = try SKTestSession(contentsOf: url)
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()

        let page = try await webView()
        let prices = try await call(page, "getProducts", "{ productIdentifiers: ['gems20', 'bundleGiant'], productType: 'inapp' }")
        print("TRIAL prices", prices)
        XCTAssertTrue(prices.contains("\"price\":0.99"), prices)

        // A purchase that arrives by itself, as a late approval or a gift code does: the game pays it, then finishes it.
        let bought = try await session.buyProduct(identifier: "gems20")
        try await wait("paid") { self.record().contains("\"\(bought.id)\"") }
        try await wait("finished") { await self.unfinished().isEmpty }

        // Refunded once finished: the game still hears of it.
        try session.refundTransaction(identifier: UInt(bought.id))
        try await wait("refunded") { self.record().contains("\"refunded\":true") }

        // The plugin leaves a purchase of its own unfinished (autoFinishTransactions).
        let own = try await call(page, "purchaseProduct", "{ productIdentifier: 'gems110', autoAcknowledgePurchases: false }")
        XCTAssertTrue(own.contains("needsFinish"), String(own.prefix(300)))

        session.askToBuyEnabled = true
        let pending = try await call(page, "purchaseProduct", "{ productIdentifier: 'gems240' }")
        XCTAssertEqual(pending, "error: Transaction pending")
        let asked = try XCTUnwrap(session.allTransactions().first { $0.pendingAskToBuyConfirmation })
        try session.approveAskToBuyTransaction(identifier: asked.identifier)
        try await wait("approved and paid") { self.record().contains("gems240") }
        try await wait("all finished") { await self.unfinished().isEmpty }
    }

    private func record() -> String {
        UserDefaults.standard.string(forKey: "CapacitorStorage.spill.purchases.v1") ?? ""
    }

    private func unfinished() async -> [UInt64] {
        var ids: [UInt64] = []
        for await result in Transaction.unfinished { ids.append(result.unsafePayloadValue.id) }
        return ids
    }

    private func wait(_ what: String, until done: () async -> Bool) async throws {
        for _ in 0..<60 {
            if await done() { return print("TRIAL ok:", what) }
            try await Task.sleep(for: .milliseconds(500))
        }
        XCTFail("Never \(what). Record: \(record()). Unfinished: \(await unfinished())")
    }

    /// The game's page, once its shop is on.
    @MainActor
    private func webView() async throws -> WKWebView {
        func find(_ view: UIView) -> WKWebView? { (view as? WKWebView) ?? view.subviews.lazy.compactMap(find).first }
        for _ in 0..<120 {
            let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows)
            if let page = windows.lazy.compactMap(find).first,
               let ready = try? await page.evaluateJavaScript("document.querySelectorAll('.gem-balance').length > 0") as? Bool, ready { return page }
            try await Task.sleep(for: .milliseconds(500))
        }
        XCTFail("The game never showed its Gems")
        throw CancellationError()
    }

    @MainActor
    private func call(_ page: WKWebView, _ method: String, _ options: String) async throws -> String {
        let script = "try { return JSON.stringify(await Capacitor.nativePromise('NativePurchases', '\(method)', \(options))) } catch (e) { return 'error: ' + e.message }"
        return try await page.callAsyncJavaScript(script, contentWorld: .page) as? String ?? "nothing"
    }
}
