import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { Apollo12Short, APOLLO12_FRAMES } from "./videos/apollo12/Apollo12";
import { HenryShort, HENRY_FRAMES } from "./videos/henry/Henry";

export const Root: React.FC = () => (
  <>
    <Composition
      id="BridgeShort"
      component={BridgeShort}
      durationInFrames={BRIDGE_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{}}
    />
    <Composition
      id="Apollo12Short"
      component={Apollo12Short}
      durationInFrames={APOLLO12_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{}}
    />
    <Composition
      id="HenryShort"
      component={HenryShort}
      durationInFrames={HENRY_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{}}
    />
  </>
);
