/**
 * Built-in skills for reverse engineering and deep research on the bot's computer.
 * Generic how-tos only; the tools they name ship in the computer image's reverse-engineering kit
 * (radare2, jadx, Apktool, binwalk, gdb, strace, mitmproxy and a Python venv at /opt/allora/re).
 */
const AUTHORIZATION_RULE = `Work only on software, files, apps, devices and services the user owns, wrote, or is clearly allowed to analyse (their own product, open source, a CTF or lab target, a bug bounty in scope, interoperability with data they own). Do not help bypass licensing, paywalls, DRM, anti-cheat or authentication, extract other people's data, or attack systems the user does not control; if a request is plainly that, say so in one line and offer the lawful version. Never run unknown binaries outside an isolated folder, and never against real accounts or production systems the user did not name.`;

export const REVERSE_ENGINEERING_SKILLS: Array<{
  name: string;
  description: string;
  body: string;
}> = [
  {
    name: "Reverse Engineer Anything",
    description: "Figure out how any app, site, API, file or binary works from the outside",
    body: `Work out how something works when there are no docs, then explain it or rebuild the part the user needs.

${AUTHORIZATION_RULE}

1. Identify the target and the goal: what it is (website, web API, Android app, desktop binary, firmware, file format, network protocol, AI agent or prompt) and what the user wants out of it (understand it, document an API, interoperate, recover data, fix a bug, build something like it).
2. Triage before diving in: \`file\`, \`strings -n 8\`, \`xxd | head\`, \`binwalk\`, \`unzip -l\`, the page's network tab, the app's manifest. Most answers come from metadata, strings and traffic, not disassembly.
3. Route to the matching skill: Web App and API Reverse Engineering for sites and services, APK Reverse Engineering for Android apps, Binary Reverse Engineering for executables and firmware, File Format and Protocol Decoding for unknown files and traffic, and Recreate from Reference when the goal is to build something that looks and works like it.
4. Work in observe, hypothesise, test loops: write each finding in work/FINDINGS.md with the evidence (offset, request, function address, screenshot), mark what is confirmed versus guessed, and test every guess (replay the request, parse the file, run the function in a debugger).
5. Deliver something usable, not just notes: an API spec (OpenAPI), a parser or client script that works, a diagram of the architecture, a clean-room rebuild, or a bug fix, plus the short FINDINGS.md.`,
  },
  {
    name: "Web App and API Reverse Engineering",
    description: "Map a site's hidden API from its traffic and write a working client",
    body: `Turn what a web app does in the browser into a documented API and a working client.

${AUTHORIZATION_RULE} Respect the site's terms and rate limits, and prefer an official API when one exists.

1. Capture: drive the flow in the computer's browser while recording traffic, with Playwright (\`page.on('request')\` and \`page.on('response')\`, or \`context.routeFromHAR\` / \`recordHar\`) or with mitmproxy (\`mitmdump -w work/flow.mitm\` and the browser pointed at the proxy, trusting ~/.mitmproxy's CA only in that browser). Do each action once, slowly, so requests map to clicks.
2. Read the front end: download the JS bundles and source maps if published, search them for fetch, axios, graphql, endpoint paths, feature flags and environment config. Pretty-print minified code with \`npx prettier\`.
3. Map each endpoint: method, URL pattern, auth (cookie, bearer token, signed header), query and body schema, response schema, pagination, errors and rate-limit headers. GraphQL: collect the operations and, if introspection is enabled, the schema. WebSockets: log message types and their order.
4. Replay to confirm: rebuild each call with curl or a Python requests script, change one field at a time to learn what is required, and note which tokens expire and how they refresh.
5. Deliver an OpenAPI spec or a typed client (TypeScript or Python) with a working example call, plus notes on auth and limits. Use only the user's own session and credentials, never anyone else's.`,
  },
  {
    name: "APK Reverse Engineering",
    description: "Decompile an Android APK to read its code, API calls and permissions",
    body: `Understand how an Android app works from its APK.

${AUTHORIZATION_RULE}

1. Get the APK from the user, their own build, or a source they are entitled to use. For split APKs or XAPK/APKM bundles, unzip and work on base.apk plus the splits.
2. Overview: \`androguard analyze\` or \`/opt/allora/re/bin/python\` with androguard to list the package, version, permissions, activities, services, receivers, exported components and signing certificate. \`aapt2 dump badging\` from the Android SDK works too.
3. Decompile: \`jadx -d work/jadx --deobf app.apk\` for readable Java/Kotlin, \`apktool d app.apk -o work/apktool\` for exact resources, AndroidManifest.xml and smali. Detect the stack: Flutter (libapp.so, use \`strings\` and blutter-style tooling), React Native (assets/index.android.bundle, often Hermes bytecode), Unity (libil2cpp.so with global-metadata.dat), Xamarin (assemblies). Each needs its own next step.
4. Find what matters: base URLs and endpoints (\`grep -rE "https?://" work/jadx\`), API keys and hardcoded secrets (report them as findings; never use someone else's), networking code (Retrofit interfaces, OkHttp interceptors), auth and storage, deep links, and third-party SDKs.
5. Dynamic checks only on the user's own device or an emulator: install with adb, watch \`adb logcat\`, and capture traffic through mitmproxy. Certificate pinning bypass and Frida hooking are only for apps the user owns or a scope that allows it.
6. Rebuild only for the user's own app or an allowed modification: \`apktool b\`, then \`zipalign\` and \`apksigner\` with the user's own key. Deliver a short report: architecture, endpoints, permissions and risks, plus any script you wrote.`,
  },
  {
    name: "Binary Reverse Engineering",
    description: "Analyse an executable, library or firmware with radare2, gdb and strace",
    body: `Work out what a compiled program does, from triage to function-level understanding.

${AUTHORIZATION_RULE} Treat every sample as untrusted: analyse statically first and run it only in a throwaway folder with no secrets around it.

1. Triage: \`file\`, \`sha256sum\`, \`readelf -h -d\` or the LIEF Python API for PE and Mach-O, \`strings -n 6 | less\`, imported libraries and functions (\`rabin2 -i\`, \`rabin2 -zz\` for strings with offsets), packers (high entropy or a UPX! header; install upx from its GitHub release and unpack with \`upx -d\` on a copy), and \`binwalk\` for embedded files.
2. Static analysis with radare2: \`r2 -A bin\`, then \`afl\` (functions), \`iz\` (strings), \`axt @ str.X\` (who uses a string), \`pdf @ sym.main\` (disassembly), \`pdc\` or the r2ghidra plugin for pseudo-C, \`VV\` for the graph. Start from main, the entry point, interesting strings and imports (network, crypto, file IO), and rename functions as you understand them. For large projects, offer to install Ghidra and run analyzeHeadless with a decompile script.
3. Dynamic analysis in isolation: \`strace -f -o work/trace.txt ./bin\` for files, network and processes, \`ltrace\` for library calls, \`gdb -q ./bin\` with breakpoints on the functions you care about to read arguments and return values. Firmware: \`binwalk -e\`, then look at the extracted filesystem's init scripts, web server and config.
4. Scripting: use /opt/allora/re/bin/python with capstone for disassembly, lief to parse or patch headers, and pyelftools for ELF details.
5. Deliver an explanation of what the program does with evidence (addresses, strings, calls), a call graph or flow diagram of the key paths, and any decoder, config extractor or patch the user asked for (patches only on their own copies).`,
  },
  {
    name: "File Format and Protocol Decoding",
    description: "Decode an unknown file format or network protocol and write a parser",
    body: `Figure out the structure of undocumented data and write a parser that round-trips it.

${AUTHORIZATION_RULE}

1. Identify: \`file\`, magic bytes (\`xxd | head -4\`), \`binwalk\` for embedded known formats, entropy (\`binwalk -E\`) to spot compression or encryption. Try the obvious first: zip, gzip, zlib (\`python -c "import zlib"\`), SQLite, JSON, MessagePack, CBOR, protobuf (\`blackboxprotobuf\` decodes it without the .proto), base64 inside text.
2. Compare samples: get several files or messages that differ in one known way (a changed name, a longer list) and diff them (\`cmp -l\`, \`xxd\` side by side). Changes reveal lengths, counts, offsets, endianness and checksums.
3. Write the structure down as you learn it in work/FORMAT.md: header, fields with offset, type, size and meaning, and how records repeat. Check checksums against CRC32, Adler-32, MD5 and SHA variants over likely ranges.
4. Network protocols: capture with mitmproxy (\`mitmdump -w work/flows\`) or a pcap the user provides, split into messages, and find the framing (length prefix, delimiter, fixed size) before the fields.
5. Write a parser in Python (or Kaitai Struct if the user wants a spec), test it on every sample, and, when asked, a writer that produces files the original program accepts. Deliver FORMAT.md, the parser, and the samples decoded to JSON.`,
  },
  {
    name: "Deep Research",
    description: "Research a question in depth from many sources and write a cited report",
    body: `Answer hard questions with a sourced report, not a quick summary of the first result.

1. Scope: restate the question, what decision it serves, the time frame and region that matter, and the depth wanted. Ask at most two questions if the scope is truly unclear; otherwise state your assumptions and start.
2. Plan: break it into 4 to 8 sub-questions and the source types each needs (official docs and filings, standards, academic papers, data sets, reputable news, expert blogs, forums for lived experience, GitHub for code). Run several subagents or searches in parallel when the tools allow.
3. Gather: search each sub-question with two or three different phrasings, open the pages you rely on (never cite a search snippet), and keep a sources list with title, publisher, date and URL. Prefer primary sources, check dates, and note when sources disagree.
4. Verify: every number, date and claim the user will act on needs a source you opened; cross-check important facts with a second independent source; label estimates and opinions as such.
5. Write: the answer first in three to five sentences, then sections per sub-question, a comparison table where options are compared, open questions and confidence, and numbered citations after each claim. Deliver it as a page or document when long, and offer the next step (a deeper dive on one part, a decision, or a monitoring routine).`,
  },
];
