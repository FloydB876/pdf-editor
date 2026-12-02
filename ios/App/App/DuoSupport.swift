import SwiftUI
import WebKit
import Capacitor

/// iPhone Duo support.
///
/// Inside an app, the web view cannot read the fold (Safari's Viewport Segments and
/// Device Posture APIs are not available in WKWebView), so this native layer reads the
/// hinge and the fold's reserved region with Apple's iOS 27.1 APIs and passes them to
/// the editor as `window.__duoUpdate({ hinge, folds })`. The editor then splits its
/// layout exactly around the fold (book and laptop poses), shows a reference page on
/// the other half, and moves the signature pad below the fold.
final class DuoBridge {
    static let shared = DuoBridge()
    weak var webView: WKWebView?
    private var state: [String: Any] = [:]

    func update(_ patch: [String: Any]) {
        for (key, value) in patch { state[key] = value }
        send()
    }

    func send() {
        guard let webView, !state.isEmpty, JSONSerialization.isValidJSONObject(state),
              let data = try? JSONSerialization.data(withJSONObject: state),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.__duoUpdate && window.__duoUpdate(\(json))", completionHandler: nil)
    }
}

/// The Capacitor bridge view controller, registering its web view with the Duo bridge.
class DuoBridgeViewController: CAPBridgeViewController {
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        DuoBridge.shared.webView = webView
        // The page may still be loading; resend once it is likely ready.
        for delay in [0.5, 1.5, 4.0] {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { DuoBridge.shared.send() }
        }
    }

}

/// Watches the hinge and the fold. Does nothing on devices or SDKs without them.
struct DuoObserver: ViewModifier {
    func body(content: Content) -> some View {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *) {
            content.modifier(DuoObserver271())
        } else {
            content
        }
        #else
        content
        #endif
    }
}

#if compiler(>=6.4)
@available(iOS 27.1, *)
private struct DuoObserver271: ViewModifier {
    func body(content: Content) -> some View {
        content
            .overlay {
                GeometryReader { proxy in
                    let regions = proxy.reservedRegions(kind: .division, options: .includeInactive)
                    let key = regions.map { [Double($0.frame.minX), Double($0.frame.minY), Double($0.frame.width), Double($0.frame.height), $0.isActive ? 1 : 0] }
                    Color.clear
                        .onAppear { report(key) }
                        .onChange(of: key) { _, newKey in report(newKey) }
                }
                .ignoresSafeArea()
                .allowsHitTesting(false)
            }
            .onHingeChange { _, context in
                if let hinge = context.hinge {
                    DuoBridge.shared.update(["hinge": ["status": "\(hinge.status)", "angle": hinge.angle.degrees]])
                } else {
                    DuoBridge.shared.update(["hinge": NSNull()])
                }
            }
    }

    private func report(_ key: [[Double]]) {
        let folds: [[String: Any]] = key.map { ["x": $0[0], "y": $0[1], "w": $0[2], "h": $0[3], "active": $0[4] == 1] }
        DuoBridge.shared.update(["folds": folds])
    }
}
#endif
