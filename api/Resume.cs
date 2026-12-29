using System.ComponentModel.DataAnnotations.Schema;

namespace Portfolio.Api;

/// <summary>
/// The owner's resume. No row means they never changed it, so the site shows the copy it ships with.
/// A row without files means they removed it, so visitors see no resume at all.
/// </summary>
public class Resume
{
    public const int TheOnlyId = 1, MaxBytes = 5 * 1024 * 1024;

    [DatabaseGenerated(DatabaseGeneratedOption.None)] public int Id { get; set; } = TheOnlyId;

    /// <summary>Changes with every upload, so that links to a new file are never answered from an old cache.</summary>
    public Guid Version { get; set; }
    public byte[]? Pdf { get; set; }

    /// <summary>A picture of the pages, drawn by the owner's browser. Phones can't show a PDF inside a page.</summary>
    public byte[]? Image { get; set; }

    /// <summary>Looks at the content, because a file's name and type are only claims.</summary>
    public static string? Problem(byte[] pdf, byte[] image) =>
        !pdf.AsSpan().StartsWith("%PDF-"u8) ? "That file isn't a PDF."
        : ImageType(image) is null ? "The preview picture isn't a WebP or JPEG image."
        : null;

    public static string? ImageType(ReadOnlySpan<byte> b) =>
        b.Length > 12 && b.StartsWith("RIFF"u8) && b[8..].StartsWith("WEBP"u8) ? "image/webp"
        : b.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg"
        : null;
}

/// <summary>State is "original", "removed" or "uploaded".</summary>
public record ResumeStatus(string State, Guid? Version);
