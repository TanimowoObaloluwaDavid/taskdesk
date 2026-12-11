package dev.taskdesk.mobile

import org.junit.Assert.assertEquals
import org.junit.Test

/** A shared file's name (#1109): never a gallery's bare MediaStore id. */
class FileNamesTest {
    @Test fun displayNameWins() {
        assertEquals("lauf4-share.png", FileNames.pick("lauf4-share.png", "831846508", "image/png", "png"))
        assertEquals("notes", FileNames.pick("  notes ", "x.txt", "text/plain", "txt"))
    }

    @Test fun bareIdBecomesTypeNameWithExtension() {
        assertEquals("image.png", FileNames.pick(null, "831846508", "image/png", "png"))
        assertEquals("image.jpg", FileNames.pick("", "1000000019", "image/jpeg", "jpg"))
        assertEquals("video.mp4", FileNames.pick(null, "42", "video/mp4", "mp4"))
        assertEquals("audio.ogg", FileNames.pick(null, "42", "audio/ogg", ".ogg"))
        assertEquals("file.pdf", FileNames.pick(null, "42", "application/pdf", "pdf"))
    }

    @Test fun segmentWithExtensionIsAName() {
        assertEquals("report.pdf", FileNames.pick(null, "docs/report.pdf", "application/pdf", "pdf"))
        assertEquals("photo-1.jpg", FileNames.pick(null, "photo-1.jpg", null, null))
    }

    @Test fun nothingKnown() {
        assertEquals("file", FileNames.pick(null, null, null, null))
        assertEquals("file", FileNames.pick(null, ".hidden", null, null))
        assertEquals("image", FileNames.pick(null, "831846508", "image/*", null))
    }
}
