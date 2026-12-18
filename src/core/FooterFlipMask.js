const COLUMNS = 96;
const EMPTY = "inset(50%)";
const UNCLIPPED = "none";
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Both compositions use the same projected opening. Its inward pass retains the
// unswept footer, then its outward pass exposes the hero.
export default class FooterFlipMask {
    constructor({ footerParts, heroFrame }) {
        this.footerParts = footerParts;
        this.heroFrame = heroFrame;
    }

    reset(width, height) {
        this.width = width;
        this.height = height;
        this.columns = Array.from({ length: COLUMNS + 1 }, (_, index) => {
            const x = width * index / COLUMNS;
            return {
                x,
                fromCenter: Math.abs(x - width / 2),
                closeTop: 0,
                closeBottom: height,
                openTop: height / 2,
                openBottom: height / 2,
            };
        });
        this.footerRects = this.footerParts.map(part => part.getBoundingClientRect());
    }

    innerRim({ rotationX, depth, radius, tube, tan }) {
        const inner = Math.max(0, radius - tube);
        const midY = this.height / 2;
        if (!inner) return () => [midY, midY];
        const focal = midY / tan;
        const toward = inner * Math.cos(rotationX);
        const vertical = inner * Math.sin(rotationX);
        const halfWidth = this.width / 2;
        const projectedWidth = focal * inner / Math.sqrt(depth ** 2 - toward ** 2);
        // Where the rim ends inside the viewport, extend its profile into the
        // periphery. Keep the centre of the composition on the actual rim curve.
        const limit = Math.min(halfWidth, projectedWidth * 0.99);
        const core = limit * 0.8;
        return distance => {
            const x = distance <= core ? distance : core + (distance - core) * (limit - core) / (halfWidth - core);
            const viewX = (x / focal) ** 2;
            // Solve the perspective projection of the two intersections of
            // this screen column with the inner circle of the torus.
            const a = inner ** 2 + viewX * toward ** 2;
            const b = viewX * depth * toward;
            const c = viewX * depth ** 2 - inner ** 2;
            const root = Math.sqrt(Math.max(0, b ** 2 - a * c));
            const projectY = sin => midY + focal * vertical * sin / (depth - toward * sin);
            const first = projectY((b - root) / a);
            const second = projectY((b + root) / a);
            return [Math.min(midY, first, second), Math.max(midY, first, second)];
        };
    }

    openingHeight(rim) {
        const [top, bottom] = rim(0);
        return bottom - top;
    }

    sweepReference(pose, marginPower = 1) {
        const rim = this.innerRim(pose);
        return {
            height: this.openingHeight(rim),
            marginPower,
            margins: this.columns.map(({ fromCenter }) => {
                const [top, bottom] = rim(fromCenter);
                return [Math.max(0, top), Math.max(0, this.height - bottom)];
            }),
        };
    }

    setSweep(footerPose, heroPose) {
        // The extra reach only bridges the full frame into the fold. Once the
        // torus starts closing, quickly bring the matte onto the inside lip.
        this.closing = this.sweepReference(footerPose, 4);
        this.opening = this.sweepReference(heroPose);
    }

    sweep(pose, reference) {
        const rim = this.innerRim(pose);
        const reach = clamp(this.openingHeight(rim) / Math.max(1, reference.height), 0, 1) ** reference.marginPower;
        return this.columns.map(({ fromCenter }, index) => {
            const [top, bottom] = rim(fromCenter);
            const [above, below] = reference.margins[index];
            return [Math.max(0, top - above * reach), Math.min(this.height, bottom + below * reach)];
        });
    }

    sampleClosing(pose) {
        this.sweep(pose, this.closing).forEach(([top, bottom], index) => {
            const column = this.columns[index];
            column.closeTop = Math.max(column.closeTop, top);
            column.closeBottom = Math.min(column.closeBottom, bottom);
        });
    }

    sampleOpening(pose) {
        this.sweep(pose, this.opening).forEach(([top, bottom], index) => {
            const column = this.columns[index];
            column.openTop = Math.min(column.openTop, top);
            column.openBottom = Math.max(column.openBottom, bottom);
        });
    }

    path(bounds, left = 0, top = 0) {
        const point = (column, y) => `${(column.x - left).toFixed(2)} ${(y - top).toFixed(2)}`;
        const upper = this.columns.map((column, index) => point(column, bounds[index][0]));
        const lower = this.columns.map((column, index) => point(column, bounds[index][1])).reverse();
        return `path("M${upper.join("L")}L${lower.join("L")}Z")`;
    }

    draw({ closingPose, openingPose, pastEdge }) {
        // Evaluate the current lip as well as the fixed samples so the clip
        // stays flush with the rendered ring between samples.
        const instant = closingPose && this.sweep(closingPose, this.closing);
        const closingBounds = instant && this.columns.map(({ closeTop, closeBottom }, index) => [
            Math.max(closeTop, instant[index][0]), Math.min(closeBottom, instant[index][1]),
        ]);
        const open = openingPose && this.sweep(openingPose, this.opening);
        const openingBounds = open && this.columns.map(({ openTop, openBottom }, index) => [
            Math.min(openTop, open[index][0]), Math.max(openBottom, open[index][1]),
        ]);
        const pathAt = (bounds, { left, top }) => bounds ? this.path(bounds, left, top) : UNCLIPPED;
        this.footerParts.forEach((element, index) => {
            element.style.clipPath = pastEdge ? EMPTY : pathAt(closingBounds, this.footerRects[index]);
        });
        this.heroFrame.style.clipPath = pastEdge ? pathAt(openingBounds, { left: 0, top: 0 }) : EMPTY;
    }

    clear() {
        for (const element of [...this.footerParts, this.heroFrame]) element.style.removeProperty("clip-path");
    }
}
