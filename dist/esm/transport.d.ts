/* Glyphwork 0.1.0, MIT, https://github.com/signalsandsorcery/glyphwork-audio-ui. Built by scripts/build.mjs from sources be3f13c3f9572c3637a2a3d62cd83adcab8ecd307dfa1889330e65994a1da409 */
export interface Place {
    /** Both count from 1. A count-in may have bar 0 or less. */
    bar: number;
    beat: number;
    /** Seconds from the beginning. Without it no time is shown. */
    seconds?: number;
}
export interface TransportOptions {
    /** What a screen reader calls it: "Position" if nothing is given. */
    label?: string;
    /** What a screen reader reads, for other words than "bar 9, beat 1, 0:16". */
    format?: (place: Place, time: string) => string;
}
export interface Transport {
    /** Call it as often as you like, for example for each picture of the screen: the page is touched only when a digit changes. */
    show(place: Place): void;
    /** Empties the element. It can be bound again. */
    remove(): void;
}
/** Seconds as a clock shows them: "0:07", "12:30", "1:02:03". What has begun but is not over does not count. */
export declare function clockText(seconds: number): string;
/**
 * Makes `host`, an empty element, a display of the place in the music. Font, size and colour are the page's; its parts are
 * `[data-part="place"]` and `[data-part="time"]`. A screen reader reads it when asked, and does not count along.
 */
export declare function bindTransport(host: HTMLElement, options?: TransportOptions): Transport;
