/**
 * Built-in skills for editing and making video on the bot's computer.
 * Generic how-tos only; the CLIs they name ship in the computer image's video kit
 * (ffmpeg, yt-dlp, allora-transcribe, scenedetect, auto-editor, MoviePy, OpenCV, edge-tts, Piper, librosa).
 */
export const VIDEO_SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "Video Editor",
    description: "Edit video like a pro: cut, trim, captions, audio, color, export",
    body: `Work as a senior video editor on the computer. Deliver a finished, watchable file, never only a plan or a command list. Edit non-destructively: keep the originals untouched in src/ and render to out/.

## 1. Check the kit once
Run \`ffmpeg -version | head -1; yt-dlp --version; scenedetect version; auto-editor --version; command -v allora-transcribe\`. These ship in the computer image; install only what is missing (\`uv pip install --python /opt/allora/video/bin/python <pkg>\`, or apt). Never reinstall what is there.

## 2. Ingest
- Files the user attached are in the workspace. For a link, download with \`yt-dlp -f "bv*[height<=1080]+ba/b" --merge-output-format mp4 -o "src/%(title).80B.%(ext)s" URL\` (add \`--js-runtimes node\` if a site needs it, \`--cookies-from-browser chromium\` only for the user's own signed-in content). Only download what the user owns or has the right to edit; say so if a request is plainly someone else's content to repost.
- Probe every source: \`ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate -of json FILE\`. Note resolution, fps, rotation and variable frame rate. Convert VFR phone clips to constant fps (\`-vf fps=30\`) before cutting so audio stays in sync.

## 3. Understand the footage before cutting
- Speech: \`allora-transcribe src/clip.mp4 --out work/clip\` writes .srt, .words.srt (one word per cue), .txt and .json with word timings. Use \`--model small\` or \`medium\` for accuracy, \`--language te\` (or hi, en, ...) when known, \`--translate\` for English subtitles.
- Shots: \`scenedetect -i src/clip.mp4 detect-adaptive list-scenes -o work save-images -n 1 -o work/thumbs\` gives every cut with a thumbnail. Look at the thumbnails to see what is on screen.
- Dead air: \`auto-editor src/clip.mp4 --edit audio:threshold=0.04 --margin 0.2s --export timeline:api=1 -o work/silence.json\` lists speech ranges without rendering.
- Contact sheet to see a whole video at once: \`ffmpeg -i src/clip.mp4 -vf "fps=1/5,scale=320:-1,tile=6x5" -frames:v 1 work/sheet.png\`.

## 4. Plan the edit as data
Write work/edl.json: an ordered list of {source, start, end, note} plus the format (aspect, fps, resolution), music, captions style and title cards. Cut on transcript word boundaries and sentence ends, never mid-word. Remove filler (um, uh, repeated takes, false starts) by dropping those words' ranges. For a story: hook in the first 3 seconds, then setup, payoff, call to action. Show the plan in one or two lines and keep going unless the user asked to approve it first.

## 5. Render
Prefer one ffmpeg filter graph per output; use MoviePy (/opt/allora/video/bin/python) when the edit is easier to script. Common recipes:
- Exact trim: \`ffmpeg -ss START -to END -i in.mp4 -c:v libx264 -crf 18 -preset medium -c:a aac -b:a 192k part.mp4\` (re-encode for frame accuracy; \`-c copy\` only for rough keyframe cuts).
- Join parts: list them in parts.txt (\`file 'part1.mp4'\`) and run \`ffmpeg -f concat -safe 0 -i parts.txt -c copy joined.mp4\`; parts must share codec, size and fps.
- Transitions: \`xfade=transition=fade:duration=0.5:offset=T\` for video and \`acrossfade=d=0.5\` for audio. Use plain cuts by default; transitions only where they help.
- Vertical 9:16 from 16:9: \`crop=ih*9/16:ih:X:0,scale=1080:1920\` with X following the subject (see the Shorts and Reels skill), or a blurred fill: \`split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20[bg];[b]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2\`.
- Speed: \`setpts=PTS/1.5\` with \`atempo=1.5\`; smooth slow motion: \`minterpolate=fps=60\`.
- Text and logos: \`drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='Title':fontsize=72:fontcolor=white:borderw=4:x=(w-tw)/2:y=h*0.1:enable='between(t,0,3)'\`; \`overlay=W-w-40:40\` for a watermark.
- Captions: burn with \`subtitles=work/clip.ass\` (see the Captions and Transcripts skill).
- Fades: \`fade=t=in:d=0.5,fade=t=out:st=END-0.5:d=0.5\` and \`afade\` to match.
- Color: \`eq=contrast=1.08:saturation=1.15:gamma=0.98\`, \`colorbalance\`, or a LUT with \`lut3d=file.cube\`. Match shots before grading the look.
- Stabilize shaky footage: \`vidstabdetect=result=work/t.trf\` pass, then \`vidstabtransform=input=work/t.trf:smoothing=20,unsharp=5:5:0.8\`.
- Audio: voice cleanup \`highpass=f=80,afftdn=nf=-25,acompressor=threshold=-18dB:ratio=3\`; loudness \`loudnorm=I=-14:TP=-1.5:LRA=11\` for social, -16 for podcasts; duck music under speech with \`sidechaincompress\`; mix with \`amix=inputs=2:duration=first\`. Use only music the user supplied or that is licensed for reuse.
- Freeze, reverse, zoom: \`tpad=stop_mode=clone:stop_duration=1\`, \`reverse,areverse\`, slow push-in \`zoompan=z='min(zoom+0.0008,1.15)':d=1:s=1920x1080\`.
- Picture in picture and split screen: \`overlay\`, \`hstack\`, \`vstack\`, \`xstack\`.
- GIF: \`fps=12,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse\`.

## 6. Export for where it goes
- Default: H.264 High, yuv420p, \`-crf 18 -preset slow -movflags +faststart\`, AAC 192k, source fps.
- Reels, Shorts, TikTok: 1080x1920, 30 fps, under 60 to 90 seconds unless asked. YouTube: 1920x1080 or 3840x2160. Square feed: 1080x1080.
- Size limit: two-pass with \`-b:v\` computed from target size and duration. Smaller and modern: libx265 \`-tag:v hvc1\` or libsvtav1, only when the player supports it.

## 7. QA before delivering
Watch your own output: extract frames at the cuts (\`ffmpeg -ss T -i out.mp4 -frames:v 1 qa_T.png\`) and look at them, check captions are in sync and inside the safe area, confirm duration, resolution and loudness (\`ffmpeg -i out.mp4 -af ebur128 -f null - 2>&1 | tail -12\`), and listen for clipped words at cut points. Fix and re-render, then send the file with attach_file, with a one-line summary of what changed. Offer the next variation (another aspect ratio, a shorter cut, translated captions) in one line.`,
  },
  {
    name: "Captions and Transcripts",
    description: "Transcribe speech and add styled, word-timed captions or subtitles",
    body: `Produce accurate, well-timed captions that look designed, not default.

1. Transcribe with word timings: \`allora-transcribe INPUT --out work/name\` (faster-whisper). Choose the model by need: base for drafts, small or medium for final work, large-v3 for hard audio or non-English. Pass \`--language\` when known (en, hi, te, ta, ...) and \`--translate\` for English subtitles from another language. Clean noisy audio first (\`ffmpeg -i in.mp4 -af "highpass=f=80,afftdn=nf=-25" -ar 16000 -ac 1 work/clean.wav\`) and transcribe that. For speaker labels or tighter word alignment, install WhisperX (\`uv pip install --python /opt/allora/video/bin/python whisperx\`) and run it on the same audio.
2. Proofread the .srt: fix names, brands, numbers and punctuation against what the user told you; never invent words for inaudible parts. Keep cues to at most two lines, about 32 characters a line for vertical video and 42 for landscape, and at least about 1 second on screen.
3. Style: convert to ASS for real styling (\`ffmpeg -i work/name.srt work/name.ass\`, then edit the Style line: font, size, PrimaryColour, OutlineColour, Outline, Shadow, Alignment, MarginV). Defaults that read well: bold sans, white text with a 3 to 4 px black outline, bottom-center at about 20 percent height for 9:16 so platform buttons do not cover it.
4. Social word-pop captions: build them from the .json word timings, one to three words per cue, highlighting the spoken word with ASS override tags (\`{\\c&H00FFFF&}\` for the active word or \`{\\k<centiseconds>}\` karaoke timing), uppercase optional, emphasis color on key words. Write the .ass with a short Python script rather than by hand.
5. Burn in: \`ffmpeg -i in.mp4 -vf "subtitles=work/name.ass" -c:v libx264 -crf 18 -c:a copy out.mp4\` (add \`:fontsdir=/usr/share/fonts\` if a font is missing). Or keep them soft: \`-i name.srt -c copy -c:s mov_text\` for MP4, srt for MKV. Deliver the .srt too so the user can upload it to YouTube.
6. Check three frames across the video for sync, overflow and readability before sending. For a transcript request, deliver clean paragraphs with timestamps every minute or at topic changes, plus a short summary and chapter list (00:00 Title) if the video is long.`,
  },
  {
    name: "Shorts and Reels",
    description: "Turn a long video into viral vertical clips with captions and hooks",
    body: `Find the best moments in long footage and turn each into a finished 9:16 clip that holds attention.

1. Transcribe the full video with \`allora-transcribe\` and detect shots with \`scenedetect ... detect-adaptive list-scenes\`.
2. Pick moments from the transcript .json: self-contained stories, strong opinions, surprising facts, punchlines, clear how-tos, emotional peaks. Each needs a hook in the first 3 seconds, one idea, and a clean ending; 20 to 60 seconds unless the user asks otherwise. Score candidates on hook, payoff and standalone sense, and pick the number the user asked for (default 3). List each with its time range, a title and the opening line, then cut them without waiting unless the user wanted to choose.
3. Tighten each clip: cut on word boundaries, remove filler words and pauses longer than about 0.4 s (\`auto-editor clip.mp4 --edit audio:threshold=0.04 --margin 0.15s -o tight.mp4\`, or drop the gaps from the word timings yourself). Jump cuts are fine; mid-word cuts are not.
4. Reframe to 1080x1920 around the speaker. Track faces with OpenCV (/opt/allora/video/bin/python: \`cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")\` sampled every few frames), smooth the crop center with a moving average so the frame glides instead of jitters, hold it still on static shots, and switch at scene cuts. Write the crop x per segment and render with \`crop\` and \`scale\`. With two speakers, follow who is talking or stack them with \`vstack\`. No face: center the action or use the blurred-fill layout.
5. Add word-pop captions (Captions and Transcripts skill), a 2 to 3 second hook title at the top, a subtle progress bar if wanted (\`drawbox=x=0:y=ih-12:w=iw*t/DUR:h=12:color=white@0.9:t=fill\`), and normalize loudness to -14 LUFS.
6. Export H.264 1080x1920 30 fps with faststart. QA each clip by looking at frames at every cut and at the caption positions, then deliver all clips with attach_file, each with a suggested title, a caption and 3 to 5 hashtags.`,
  },
  {
    name: "Motion Graphics Video",
    description: "Make animated videos from code: intros, explainers, promos, 3D scenes",
    body: `Create video from code when there is no footage, or to add titles, lower thirds, animated charts and intros to an edit. Pick the lightest tool that fits:

- Remotion (React, best for templated and data-driven video): \`npx create-video@latest --yes --blank my-video\`, build compositions in src/ with \`useCurrentFrame\`, \`interpolate\` and \`spring\`, \`<Sequence>\` for timing, \`<OffthreadVideo>\`, \`<Audio>\` and \`<Img>\` for media, then \`npx remotion render <CompositionId> out/video.mp4\`. Check its license terms before commercial use by a company and tell the user if it may need a paid license.
- HTML to video (HyperFrames or any HTML/CSS/GSAP page): author the animation as a web page driven by a timeline, then render it deterministically with the project's CLI, or capture it frame by frame with Playwright and assemble with \`ffmpeg -framerate 30 -i frames/%05d.png -pix_fmt yuv420p out.mp4\`.
- Three.js for 3D scenes, products and logo reveals: render a fixed-step animation loop to frames (never real time) and assemble with ffmpeg.
- Pure ffmpeg for simple titles, lower thirds and kinetic text with drawtext and overlay, and MoviePy for quick scripted compositions.

Craft rules:
1. Write a short storyboard first: duration, aspect ratio, scenes with timings, on-screen text, voiceover lines, music mood and brand colors and fonts.
2. Motion design: ease everything (no linear moves), stagger elements by 2 to 4 frames, keep text on screen long enough to read twice, hold each key message at least 1.5 seconds, use one accent color, align to a grid, and keep titles inside the safe area.
3. Timing to audio: place cuts and accents on beats (detect with \`aubio\` or energy peaks from ffmpeg astats) or on voiceover words from \`allora-transcribe\`.
4. Render at the target size and fps (1080x1920 or 1920x1080, 30 fps), then do a final ffmpeg pass for loudness and faststart.
5. QA by looking at frames from each scene, fix overlaps and cut-off text, then deliver the MP4 with attach_file and keep the project folder so the user can ask for changes.`,
  },
  {
    name: "AI Voiceover",
    description: "Write and record a natural AI voiceover, then mix it under the video",
    body: `Produce a clean, natural voiceover track timed to the picture, not a robotic read pasted on top.

1. Script first: write for the ear. Short sentences, one idea each, about 150 words a minute (2.5 words a second), numbers written the way they are spoken. Time each line to the shot it plays over and show the script in a few lines unless the user already gave one.
2. Pick a voice. Online and highest quality: \`edge-tts --list-voices\` (filter by locale, such as en-IN, hi-IN, te-IN, en-US), then \`edge-tts --voice en-US-AndrewMultilingualNeural --rate=+5% --text "..." --write-media work/vo_01.mp3 --write-subtitles work/vo_01.vtt\`. Offline: Piper (\`piper --model en_US-lessac-medium --output_file work/vo_01.wav\` reading the text on stdin; download the voice once with \`/opt/allora/video/bin/python -m piper.download_voices en_US-lessac-medium\`). Use a hosted voice model (OpenAI, ElevenLabs) only through a key the user connected.
3. Never clone or imitate a real person's voice unless the user confirms it is their own voice or they have that person's consent. Say so plainly if asked to.
4. Generate one file per line or paragraph so timing and retakes stay easy. Trim silence (\`silenceremove=start_periods=1:start_threshold=-50dB\`), then place each line at its start time with \`adelay=MS|MS\` and \`amix\`, or lay them out in MoviePy.
5. Mix: voice up front at about -16 LUFS for the full track (-14 for social), music ducked 12 to 18 dB under speech with \`sidechaincompress=threshold=0.03:ratio=8:attack=20:release=300\`, light \`acompressor\` and a de-esser (\`deesser\`) on the voice.
6. Captions come free: the .vtt from edge-tts or \`allora-transcribe\` on the final voice. Listen to the joins, check sync at three points, then deliver the video with attach_file and the voice file on its own if useful.`,
  },
  {
    name: "B-roll and Stock Footage",
    description: "Find, generate and place B-roll that covers cuts and shows the story",
    body: `Cover jump cuts and illustrate what is being said with shots that match the words.

1. Read the transcript and mark B-roll moments: every noun or claim that can be shown, every jump cut longer than about 3 seconds on one face, and lists or numbers that suit a graphic. Aim for a visual change every 3 to 6 seconds on social, slower on long-form.
2. Sources, in order: the user's own footage first (scan it with scenedetect thumbnails), then free licensed stock: the Pexels API (\`https://api.pexels.com/videos/search?query=...&orientation=portrait\`, key from the user) or Pixabay, then the bot's own image or video generation when nothing fits, then motion graphics (Motion Graphics Video skill) for numbers, maps and lists. Keep a credits.txt of every source and its license; never use footage from films, TV, or other creators without the right to.
3. Conform every clip before placing it: same resolution, aspect, fps and color space as the edit (\`scale=...:force_original_aspect_ratio=increase,crop=...,fps=30,format=yuv420p\`). Turn stills into motion with a slow zoompan so nothing sits frozen.
4. Place B-roll over the main audio, not instead of it: \`overlay=enable='between(t,A,B)'\`, starting on the spoken word it illustrates and lasting 2 to 5 seconds. Add a short crossfade only if a hard cut feels jarring.
5. Check frames at each insert for black edges, mismatched color and watermarks, then deliver with attach_file and the credits.`,
  },
  {
    name: "Color Grading",
    description: "Correct, match and grade video color for a consistent cinematic look",
    body: `Grade in two passes: correct and match first, then apply the look. Never grade before shots match.

1. Measure, do not guess: export a frame per shot and view scopes (\`ffmpeg -i in.mp4 -vf "split[a][b];[b]waveform=g=green:fl=1[w];[a][w]vstack" -frames:v 1 work/scope.png\`, or \`vectorscope\` and \`histogram\`). Look at the images.
2. Correct: set black and white points (\`colorlevels\` or \`curves\`), neutralize casts with \`colorbalance\` or \`colortemperature\`, fix exposure, and keep skin tones near the vectorscope skin line. Log footage (S-Log, V-Log, D-Log) needs its manufacturer's conversion LUT first with \`lut3d\`.
3. Match: pick a hero shot, then bring every other shot of that scene to it, frame side by side with \`hstack\` until they read the same.
4. Look: one consistent grade over everything. Teal and orange (\`colorbalance=rs=-.05:bs=.08:rh=.06:bh=-.05\`), warm film (lifted blacks with \`curves=all='0/0.05 1/0.95'\`, slight grain with \`noise=alls=6:allf=t\`), clean commercial (gentle contrast, more saturation), or a .cube LUT the user supplied or one you build with a small Python script. Apply LUTs at partial strength by blending with the corrected shot.
5. Finish: keep legal range for delivery (\`format=yuv420p\`, tv range), sharpen lightly only if soft (\`unsharp=5:5:0.5\`), compare before and after frames side by side, and deliver the graded file plus the LUT or filter chain so the look can be reused.`,
  },
  {
    name: "Podcast and Audio Cleanup",
    description: "Clean up voice audio and edit a podcast or interview to broadcast level",
    body: `Make speech sound like it was recorded in a good room, then edit it tight.

1. Inspect: \`ffmpeg -i in.wav -af ebur128 -f null - 2>&1 | tail -12\` for loudness and \`astats\` for peaks, noise floor and clipping. Listen to a few seconds of the noisiest part.
2. Clean in this order: high-pass at 70 to 90 Hz, noise reduction (\`afftdn=nf=-25\`, or \`arnndn\` with an RNNoise model for heavy noise), remove clicks (\`adeclick\`), tame room echo gently, de-ess (\`deesser\`), compress (\`acompressor=threshold=-20dB:ratio=3:attack=10:release=200\`), then light EQ presence around 3 to 5 kHz with \`equalizer\`. Do not over-process; voices should not sound underwater.
3. Edit: transcribe with \`allora-transcribe\`, remove filler words, false starts, long pauses (cap at about 0.6 s) and off-topic tangents from the word timings, with 10 to 20 ms fades at every cut so nothing clicks.
4. Multi-speaker: align separate tracks, gate each speaker when the other talks, and balance levels so no one is louder.
5. Master to -16 LUFS integrated and -1 dBTP true peak for podcasts (\`loudnorm\` two-pass), -14 for video platforms. Export WAV for archive and MP3 192k or AAC for publishing, add intro and outro music the user supplied, and write show notes with chapters from the transcript.`,
  },
  {
    name: "Music-synced Montage",
    description: "Cut a montage, trailer or highlight reel to the beat of a music track",
    body: `Make an edit that feels musical: cuts land on beats, energy follows the song.

1. Analyse the track: \`/opt/allora/video/bin/python\` with librosa (\`librosa.beat.beat_track\` for tempo and beat times, \`librosa.onset.onset_detect\` for hits, RMS energy for sections). Mark the drop, the build and the outro. Use only music the user supplied or that is licensed for this use.
2. Rank the footage: scenedetect for shots, then pick the strongest moments (motion, faces, reactions, peaks). Look at the thumbnails.
3. Map shots to beats in an EDL: short cuts on every beat or half-beat during high energy, longer holds in calm sections, the best shot on the drop. Start each cut on a beat time, snapped to the nearest frame.
4. Polish: speed ramps into the drop (\`setpts\` segments), flash or zoom accents on big hits, a title card at the start and a logo or call to action at the end, matched color across shots.
5. Render with the music as the master clock, fade the music out on a phrase end, check that cuts land on beats by listening and by frames at three beat times, then deliver with attach_file.`,
  },
];
