import type {IpcMain, IpcRenderer} from "electron";
import {Image} from "../api/image";

// Shared

export const MESSAGING_CHANNEL = "system";

export function onMessage<
    I extends IpcMain | IpcRenderer,
    M extends (I extends IpcMain ? RendererMessage : MainMessage),
    R extends (I extends IpcMain ? MainMessage : RendererMessage)
>(
    ipc: I,
    type: M["type"],
    handler: ((message: M) => Promise<R | null> | R | null)
) {
    ipc.on(MESSAGING_CHANNEL, (event, payload) => {
        if (typeof payload !== "object" || type !== payload["type"]) return;
        (async () => {
            const response = await handler(payload as unknown as M);
            if (!response) return;
            if ("reply" in event) {
                event.reply(MESSAGING_CHANNEL, response);
            } else {
                (ipc as IpcRenderer).send(MESSAGING_CHANNEL, response);
            }
        })().catch(console.error);
    });
}

export async function awaitMessage<
    I extends IpcMain | IpcRenderer,
    M extends (I extends IpcMain ? RendererMessage : MainMessage)
>(
    ipc: I,
    type: M["type"],
    condition: ((message: M) => boolean) = (() => true)
): Promise<M> {
    const bind = (() => {
        return new Promise<M | null>((resolve) => {
            ipc.once(MESSAGING_CHANNEL, (_event, payload) => {
                if (typeof payload !== "object" ||
                    type !== payload["type"] ||
                    !condition(payload as unknown as M)
                ) {
                    resolve(null);
                } else {
                    resolve(payload as unknown as M);
                }
            });
        });
    });

    let ret: M | null;
    do {
        ret = await bind();
    } while (!ret);

    return ret;
}

// Renderer

export type RendererMessage = RendererOpenMessage;

export type RendererOpenMessage = {
    readonly type: "open"
};

// Main

export type MainMessage = MainOpenStatusMessage;

export type MainOpenStatusMessage = {
    readonly type: "openStatus",
    readonly content: null,
    readonly error: string
} | {
    readonly type: "openStatus",
    readonly content: Image[],
    readonly error: null
};
