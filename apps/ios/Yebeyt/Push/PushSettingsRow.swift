import SwiftUI

/// «اعلان‌ها» in the settings: «روشن» or «خاموش», and a tap asks (never asked yet) or opens the app's page in the system Settings.
struct PushSettingsRow: View {
    private let permission = PushPermission.shared
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        Button { Task { await permission.settingsRowTapped() } } label: {
            HStack(spacing: 8) {
                Text(PushCopy.settingsRow).font(.ui(14, weight: .medium)).foregroundStyle(Tokens.Colors.ink)
                Spacer(minLength: 8)
                Text(permission.status == .allowed ? PushCopy.on : PushCopy.off).font(.ui(13)).foregroundStyle(Tokens.Colors.muted).lineLimit(1)
                LineIcon(shape: ChevronLeftIcon(), size: 18, lineWidth: 2.4, fill: nil).foregroundStyle(Tokens.Colors.muted)
            }
            .padding(.vertical, 13)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("settingsPush")
        // The person may have changed it in Settings and come back.
        .task(id: scenePhase) { if scenePhase == .active { await permission.refresh() } }
    }
}
