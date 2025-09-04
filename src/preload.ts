import {contextBridge} from "electron";
import {ImageAPIImpl} from "./preload/image";

// window.images
contextBridge.exposeInMainWorld("images", ImageAPIImpl);
