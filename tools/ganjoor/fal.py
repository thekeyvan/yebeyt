"""The readings of the fal (fal.json): «حافظ چی می‌گه؟» for each of the 495 ghazals of Hafez.

A reading is the text written in curation.json (`fal`: poem path -> text), else Ganjoor's meaning of the ghazal's
first couplet (the couplet the fal shows), whitespace collapsed; a ghazal with neither has no entry, and the app
hides the card. The ghazal's own `summary` is never used."""

PREFIX = "/hafez/ghazal/"


def tidy(text):
    return " ".join((text or "").split())


def readings(poems, written):
    """{poem path: reading} for the ghazals among `poems` ({path: couplets}), sorted by path."""
    ghazals = {path: couplets for path, couplets in poems.items() if path.startswith(PREFIX)}
    unknown = sorted(path for path in written if path not in ghazals)
    if unknown:
        raise ValueError(f"curation.json `fal` names poems that are not ghazals of Hafez: {unknown[:5]}")
    result = {}
    for path in sorted(ghazals):
        couplets = ghazals[path]
        text = tidy(written.get(path)) or tidy(couplets[0].get("meaning") if couplets else None)
        if text:
            result[path] = text
    return result
