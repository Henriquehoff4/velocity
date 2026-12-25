namespace Velocity.Engine;

/// <summary>
/// Text shown to the user, in the language of the window. The app passes it in VELOCITY_LANG.
/// </summary>
public static class Lang
{
    public static readonly bool Portuguese = IsPortuguese(Environment.GetEnvironmentVariable("VELOCITY_LANG"));

    public static string Pick(string english, string portuguese) => Portuguese ? portuguese : english;

    private static bool IsPortuguese(string? tag) =>
        tag is not null && (tag.Equals("pt", StringComparison.OrdinalIgnoreCase) || tag.StartsWith("pt-", StringComparison.OrdinalIgnoreCase));
}
