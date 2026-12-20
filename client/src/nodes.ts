import { Node, type NodeOptions } from "./node.js";
import type { RtcRegion } from "./types.js";

export interface NodesHooks {
    setupNode?: (node: Node) => void;
    onNodeAdd?: (node: Node) => void;
    onNodeRemove?: (node: Node) => void;
}

export class Nodes extends Map<string, Node> {
    readonly #hooks: NodesHooks;

    constructor(hooks: NodesHooks = {}) {
        super();
        this.#hooks = hooks;
    }

    add(options: NodeOptions) {
        if (this.has(options.name)) {
            throw new Error(`Node "${options.name}" already exists`);
        }

        const node = new Node(options);
        this.#hooks.setupNode?.(node);
        this.set(options.name, node);
        this.#hooks.onNodeAdd?.(node);

        return node;
    }

    remove(name: string) {
        const node = this.get(name);
        if (!node) return false;

        this.delete(name);
        node.disconnect();
        this.#hooks.onNodeRemove?.(node);

        return true;
    }

    connectAll() {
        return Promise.allSettled(Array.from(this.values(), (node) => node.connect()));
    }

    disconnectAll() {
        for (const node of this.values()) {
            node.disconnect();
        }
    }

    getBest(rtcRegion?: RtcRegion): Node | undefined {
        const regionalNode = rtcRegion ? this.#findWithLeastPlayers(rtcRegion) : undefined;
        return regionalNode ?? this.#findWithLeastPlayers();
    }

    getPreferredNode(nodeId?: string, rtcRegion?: RtcRegion): Node | undefined {
        if (!nodeId) return this.getBest(rtcRegion);

        const node = this.get(nodeId);
        if (!node?.connected || node.draining) return undefined;

        return node;
    }

    #findWithLeastPlayers(rtcRegion?: RtcRegion) {
        let bestNode: Node | undefined;
        let lowestCount = Infinity;

        for (const node of this.values()) {
            if (!node.connected || node.draining) continue;

            if (rtcRegion && !node.regions.includes(rtcRegion)) continue;

            if (node.stats.players < lowestCount) {
                lowestCount = node.stats.players;
                bestNode = node;
            }
        }

        return bestNode;
    }
}

export type NodesCollection = ReadonlyMap<string, Node> & Pick<
    Nodes,
    "add" | "remove" | "connectAll" | "disconnectAll" | "getBest" | "getPreferredNode"
>;