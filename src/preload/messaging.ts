import { ipcRenderer } from "electron";
import { RendererMessage, MESSAGING_CHANNEL } from "../ipc/messaging";

//

export function sendMessage<M extends RendererMessage>(message: M) {
    ipcRenderer.send(MESSAGING_CHANNEL, message);
}
