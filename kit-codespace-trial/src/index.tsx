// SCAFFOLDING — written for this trial by Layla's desk. NOT kit content.
// Registers the kit's stock composition (BridgeShort) from the unmodified kit
// sources in ./videos/bridge/ (copied byte-identical from the owner's sent zip:
// templates/bridge/). Mirrors the registration pattern of the kit's own
// templates/sandbox_index_example.tsx, pointed at the in-project location.
import React from "react";
import { Composition, registerRoot } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";

const Root: React.FC = () => (
  <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
