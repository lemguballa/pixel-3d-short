// Entry: "Operation Neptune Spear" (Abbottabad, 2011; pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { NeptuneShort, NEPTUNE_FRAMES } from "../../videos/neptune/Neptune";

const Root: React.FC = () => <Composition id="NeptuneShort" component={NeptuneShort} durationInFrames={NEPTUNE_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
