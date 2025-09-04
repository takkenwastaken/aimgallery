import {ipcRenderer} from "electron";
import {sendMessage} from "./messaging";
import {awaitMessage} from "../ipc/messaging";
import {Image, ImageAPI} from "../api/image";

//

export const ImageAPIImpl: ImageAPI = Object.freeze({
    open(): Promise<Image[]> {
        const ret = awaitMessage(ipcRenderer, "openStatus");
        sendMessage({ type: "open" });
        return ret.then((message) => {
            if (message.error) throw new Error(message.error);
            return message.content;
        });
    }
});
