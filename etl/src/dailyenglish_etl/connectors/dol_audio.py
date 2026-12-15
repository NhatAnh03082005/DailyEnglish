import hashlib
import subprocess

# Two MP3 encodings of the same spoken DOL intro. Skip the variable file header.
INTRO_SIGNATURES = {
    "d071c45c124fa125760487ec032c50a9f553112c2b44a0dca70a7e2be6522802",
    "8caeece6e4033bc37e63494dee26520d8b832401e2f546e073107cfb354211f7",
}
# The intro ends before 5.57 s and the earliest question audio starts after 5.80 s.
CUT_SECONDS = "5.65"


def remove_intro(content_type, data):
    if content_type != "audio/mpeg" or hashlib.sha256(data[1024:8192]).hexdigest() not in INTRO_SIGNATURES:
        return data
    try:
        result = subprocess.run(
            ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
             "-ss", CUT_SECONDS, "-map", "0:a:0", "-map_metadata", "-1", "-c:a", "copy",
             "-f", "mp3", "pipe:1"],
            input=data, capture_output=True, check=True, timeout=20,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise ValueError("Không thể cắt đoạn giới thiệu khỏi audio DOL.") from exc
    if not 0 < len(result.stdout) < len(data):
        raise ValueError("Audio DOL sau khi cắt có dung lượng không hợp lệ.")
    return result.stdout
