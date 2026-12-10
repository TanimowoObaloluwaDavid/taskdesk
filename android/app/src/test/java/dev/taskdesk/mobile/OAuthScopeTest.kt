package dev.taskdesk.mobile

import dev.taskdesk.mobile.vault.OAuth
import dev.taskdesk.mobile.vault.VaultProvider
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** A read approval sends a token only when the provider's answer holds nothing but read scopes. */
class OAuthScopeTest {
    @Test
    fun readOnly() {
        assertTrue(OAuth.onlyReads("google", "https://www.googleapis.com/auth/gmail.readonly openid https://www.googleapis.com/auth/userinfo.email"))
        assertFalse(OAuth.onlyReads("google", "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send"))
        assertFalse(OAuth.onlyReads("google", null))
        assertFalse(OAuth.onlyReads("google", ""))
        // Microsoft answers with or without the Graph prefix.
        assertTrue(OAuth.onlyReads("microsoft", "Mail.Read User.Read openid profile email"))
        assertTrue(OAuth.onlyReads("microsoft", "https://graph.microsoft.com/Files.Read"))
        assertFalse(OAuth.onlyReads("microsoft", "Mail.Read Mail.Send"))
        // Apps Script: reading is a read scope, writing is not.
        assertTrue(OAuth.onlyReads("google", "https://www.googleapis.com/auth/script.projects.readonly openid"))
        assertFalse(OAuth.onlyReads("google", "https://www.googleapis.com/auth/script.projects"))
    }

    /** Apps Script is in the read list; an account signed in before it falls back to the older list. */
    @Test
    fun appsScriptAndOlderAccounts() {
        val read = OAuth.readScopes("google")
        assertTrue(read.contains("https://www.googleapis.com/auth/script.projects.readonly"))
        assertTrue(read.all { it.endsWith(".readonly") })
        val older = OAuth.olderReadScopes("google")!!
        assertFalse(older.contains("https://www.googleapis.com/auth/script.projects.readonly"))
        assertTrue(read.containsAll(older))
        assertTrue(OAuth.olderReadScopes("microsoft") == null)
    }

    /** A sign-in asks for the server's scopes plus this app's read scopes it lacks, once each. */
    @Test
    fun signInAddsOwnReadScopes() {
        val p = VaultProvider("google", "Google", "x", "a", "t", "r", signIn = mapOf("read" to "openid email https://www.googleapis.com/auth/gmail.readonly", "write" to "openid email https://www.googleapis.com/auth/gmail.modify"))
        val read = OAuth.signInScope(p, false).split(' ')
        assertTrue(read.containsAll(listOf("openid", "email", "https://www.googleapis.com/auth/script.projects.readonly")))
        assertTrue(read.count { it == "https://www.googleapis.com/auth/gmail.readonly" } == 1)
        assertTrue(OAuth.signInScope(p, true).split(' ').contains("https://www.googleapis.com/auth/gmail.modify"))
    }
}
