import './renderer/main.css';
import {Listing} from "./renderer/listing";
import {Image} from "./api/image";
import {Stats} from "./renderer/stats";

window.addEventListener("DOMContentLoaded", () => {
    const listingElement = document.querySelector<HTMLElement>("#images");
    const displayElement = document.querySelector<HTMLElement>("#display");
    const openElement = document.querySelector<HTMLElement>("#open");
    const statsElement = document.querySelector<HTMLElement>("#stats");
    if (!listingElement || !displayElement || !openElement || !statsElement) {
        throw new Error("Missing required element(s)");
    }

    const stats = new Stats(statsElement);

    function setDisplay(image: Image | null) {
        stats.setImage(image ? image.url : null);

        let tag = displayElement.querySelector("img");
        if (tag) {
            if (!image) {
                tag.remove();
                return;
            }
        } else {
            if (!image) {
                return;
            }
            tag = document.createElement("img");
            tag.setAttribute("fetchpriority", "high");
            displayElement.appendChild(tag);
        }

        tag.src = image.url;
        tag.alt = image.name;
    }

    const listing = new Listing(listingElement);
    listing.onSelect(setDisplay);

    openElement.addEventListener("click", () => {
        setDisplay(null);
        listing.setImages([]);

        window.images.open().then((images) => {
            listing.setImages(images);
        }).catch(console.error);
    });

    document.addEventListener("keydown", (e) => {
        if (e.code === "ArrowLeft") {
            listing.translate(-1);
        } else if (e.code === "ArrowRight") {
            listing.translate(1);
        }
    });
});
