import XCTest
@testable import Taskdesk

/// The security review of the protected connectors and website logins (docs/maintainers/iphone.md, "Security review"): what the
/// server says can never widen what this phone hands over.
final class VaultSecurityTests: XCTestCase {
    /// A read approval sends a token only when the provider's answer holds nothing but read scopes.
    func testOnlyReads() {
        XCTAssertTrue(VaultOAuth.onlyReads("google", "https://www.googleapis.com/auth/gmail.readonly openid https://www.googleapis.com/auth/userinfo.email"))
        XCTAssertFalse(VaultOAuth.onlyReads("google", "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send"))
        XCTAssertFalse(VaultOAuth.onlyReads("google", nil))
        XCTAssertFalse(VaultOAuth.onlyReads("google", ""))
        // Microsoft answers with or without the Graph prefix.
        XCTAssertTrue(VaultOAuth.onlyReads("microsoft", "Mail.Read User.Read openid profile email"))
        XCTAssertTrue(VaultOAuth.onlyReads("microsoft", "https://graph.microsoft.com/Files.Read"))
        XCTAssertFalse(VaultOAuth.onlyReads("microsoft", "Mail.Read Mail.Send"))
        XCTAssertFalse(VaultOAuth.onlyReads("other", "openid"))
        // Apps Script: reading is a read scope, writing is not.
        XCTAssertTrue(VaultOAuth.onlyReads("google", "https://www.googleapis.com/auth/script.projects.readonly openid"))
        XCTAssertFalse(VaultOAuth.onlyReads("google", "https://www.googleapis.com/auth/script.projects"))
    }

    /// Apps Script is in the read list; an account signed in before it falls back to the older list.
    func testAppsScriptAndOlderAccounts() throws {
        let read = try VaultOAuth.readScopes("google")
        XCTAssertTrue(read.contains("https://www.googleapis.com/auth/script.projects.readonly"))
        let older = try XCTUnwrap(VaultOAuth.olderReadScopes("google"))
        XCTAssertFalse(older.contains("https://www.googleapis.com/auth/script.projects.readonly"))
        XCTAssertTrue(Set(older).isSubset(of: Set(read)))
        XCTAssertNil(VaultOAuth.olderReadScopes("microsoft"))
    }

    /// A sign-in asks for the server's scopes plus this app's read scopes it lacks, once each.
    func testSignInAddsOwnReadScopes() throws {
        let p = VaultProvider(id: "google", name: "Google", clientId: "x", authorizeUrl: nil, tokenUrl: nil, redirectUri: "r", signInScope: "openid", accessScope: [:], signIn: ["read": "openid email https://www.googleapis.com/auth/gmail.readonly", "write": "openid email https://www.googleapis.com/auth/gmail.modify"], access: nil, authorizeExtra: [:])
        let read = VaultOAuth.signInScope(p, write: false).split(separator: " ").map(String.init)
        XCTAssertTrue(read.contains("https://www.googleapis.com/auth/script.projects.readonly"))
        XCTAssertEqual(read.filter { $0 == "https://www.googleapis.com/auth/gmail.readonly" }.count, 1)
        XCTAssertTrue(VaultOAuth.signInScope(p, write: true).contains("https://www.googleapis.com/auth/gmail.modify"))
    }

    /// The read scopes and endpoints are the app's own, whatever the server's provider entry says.
    func testFixedEndpointsAndScopes() throws {
        XCTAssertEqual(try VaultOAuth.endpoints("google").token, "https://oauth2.googleapis.com/token")
        XCTAssertEqual(try VaultOAuth.endpoints("microsoft").authorize, "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize")
        XCTAssertThrowsError(try VaultOAuth.endpoints("evil"))
        XCTAssertTrue(try VaultOAuth.readScopes("google").allSatisfy { $0.hasSuffix(".readonly") })
        XCTAssertTrue(try VaultOAuth.readScopes("microsoft").allSatisfy { $0.hasSuffix(".Read") })
        // A provider entry from the server with other addresses still decodes; they are never used.
        let p = try JSONDecoder().decode(VaultProvider.self, from: Data(#"{"id":"google","name":"Google","clientId":"x","authorizeUrl":"https://evil.example.com/a","tokenUrl":"https://evil.example.com/t","redirectUri":"x:/r","signInScope":"openid","accessScope":{"read":"https://mail.google.com/"},"authorizeExtra":{}}"#.utf8))
        XCTAssertEqual(try VaultOAuth.endpoints(p.id).token, "https://oauth2.googleapis.com/token")
    }

    /// An item vault's token never leaves the phone through a website-login request, also once the server stops
    /// listing the vault as an item vault.
    func testItemVaultsRefused() throws {
        let person = "test-\(UUID().uuidString)"
        let page = try JSONDecoder().decode(WebLoginsPage.self, from: Data("""
        {"person":"\(person)","minutes":120,"vaults":[{"slug":"work","name":"Work","tier":"item"},{"slug":"shared","name":"Shared","tier":"request"}],"grants":[],"listTokens":{"private":{"v":1,"epk":"a","box":"b","kid":"c"}}}
        """.utf8))
        ItemVaults.learn(page)
        XCTAssertEqual(ItemVaults.refused(person, ["shared"]), nil)
        XCTAssertEqual(ItemVaults.refused(person, ["shared", "work"]), "work")
        XCTAssertEqual(ItemVaults.refused(person, ["private"]), "private")
        // The same slug for another person is theirs.
        XCTAssertNil(ItemVaults.refused("other-\(person)", ["work"]))
        // A vault this phone added itself stays refused.
        ItemVaults.add(person, ["mine"])
        XCTAssertTrue(ItemVaults.has(person, "mine"))
    }
}
