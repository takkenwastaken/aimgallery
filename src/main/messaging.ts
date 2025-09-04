import {ipcMain, dialog, protocol, Session} from "electron";
import {onMessage, MainOpenStatusMessage} from "../ipc/messaging";
import {randomUUID} from "node:crypto";
import * as path from "node:path";
import * as fs from "node:fs/promises";
import type {Dirent, ReadStream} from "node:fs";
import {Readable} from "node:stream";
import {Image} from "../api/image";

//

function getMime(name: string): string | null {
    // https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types
    const ext = name.substring(name.lastIndexOf(".") + 1);
    switch (ext) {
        case "png":
            return "image/png";
        case "jpg":
        case "jpeg":
        case "jfif":
        case "pjpeg":
        case "pjp":
            return "image/jpeg";
        case "bmp":
            return "image/bmp";
        case "gif":
            return "image/gif";
        case "webp":
            return "image/webp";
        case "avif":
            return "image/avif";
        case "svg":
            return "image/svg+xml";
        case "tif":
        case "tiff":
            return "image/tiff";
        default:
            return null;
    }
}

class Shard {

    static readonly SCHEME: string = "shard";

    //

    readonly path: string;
    readonly mime: string;

    constructor(path: string, mime: string) {
        this.path = path;
        this.mime = mime;
    }

}

class Context {

    readonly shards: Record<string, Shard> = {};

    async open(): Promise<Image[]> {
        this.clearShards();

        const response = await dialog.showOpenDialog({
            properties: [ "openDirectory" ]
        });
        if (response.canceled) throw new Error("Dialog cancelled");
        const paths = response.filePaths;
        if (paths.length === 0) throw new Error("Selection empty");

        const selection = response.filePaths[0];
        const dir = await fs.opendir(selection);
        const ret: Image[] = [];
        try {
            let next: Dirent | null;
            while ((next = await dir.read()) !== null) {
                if (!next.isFile()) continue;
                const mime = getMime(next.name);
                if (!mime) continue;

                const shardID = randomUUID();
                this.shards[shardID] = new Shard(
                    path.join(selection, next.name),
                    mime
                );
                ret.push({
                    name: next.name,
                    url: `${Shard.SCHEME}://${shardID}/`
                });
            }
        } finally {
            await dir.close();
        }

        return ret;
    }

    private clearShards() {
        for (const key of Object.keys(this.shards)) {
            delete this.shards[key];
        }
    }

}

export function setupProtocol() {
    protocol.registerSchemesAsPrivileged([
        {
            scheme: Shard.SCHEME,
            privileges: {
                bypassCSP: true,
                standard: true,
                corsEnabled: true,
                secure: true,
                supportFetchAPI: true
            }
        }
    ]);
}

export function setupMessaging(s: Session) {
    const ctx = new Context();

    onMessage(ipcMain, "open", async () => {
        let ret: MainOpenStatusMessage;
        try {
            const content = await ctx.open();
            ret = {
                type: "openStatus",
                content,
                error: null
            };
        } catch (e) {
            ret = {
                type: "openStatus",
                content: null,
                error: `${e}`
            };
        }
        return ret;
    });

    s.protocol.handle(Shard.SCHEME, async (req) => {
        const url = new URL(req.url);
        const id = url.hostname;
        const shard = ctx.shards[id];
        if (!shard) {
            return new Response(null, {
                status: 404
            });
        }

        if (req.method !== "GET") {
            return new Response(null, {
                status: 405
            });
        }

        let status = 200;
        const headers: Record<string, string> = {
            "Content-Type": shard.mime
        };

        const handle = await fs.open(shard.path);
        const stat = await handle.stat({ bigint: true });
        let stream: ReadStream;

        const range = req.headers.get("Range");
        let match: RegExpMatchArray | null;
        if (range && (match = /^bytes=(\d+)?-(\d+)?$/.exec(range)) !== null) {
            const min = match[1] ? BigInt(match[1]) : 0n;
            const max = match[2] ? BigInt(match[2]) : stat.size;
            if (min < 0 || max > stat.size || min > max ||
                min > Number.MAX_SAFE_INTEGER || max > Number.MAX_SAFE_INTEGER
            ) {
                await handle.close();
                return new Response(null, {
                    status: 416
                });
            }

            status = 206;
            headers["Content-Range"] = `bytes ${min}-${max}/${stat.size}`;
            stream = handle.createReadStream({
                autoClose: true,
                start: Number(min),
                end: Number(max)
            });
        } else {
            headers["Content-Length"] = `${stat.size}`;
            headers["ETag"] = `W/"${stat.mtimeMs}"`;
            stream = handle.createReadStream({ autoClose: true });
        }

        const webStream = Readable.toWeb(stream);
        return new Response(webStream as BodyInit, {
            status,
            headers
        });
    });
}
