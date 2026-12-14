export const motion = {
    // Extra height in Figma px, added to the space below the headline in the first viewport.
    showreel: {
        growth: 476,
        mobileGrowth: 322,
        growEase: [.25, .384, .65, .918],
        mobileGrowEase: [.2, .596, .05, .627],
        openDuration: 1100,
        openEase: [.76, 0, .24, 1],
        closeDuration: 900,
        closeEase: [.76, 0, .24, 1],
    },
    // Mask reveal for the ideas heading (word by word) and paragraph (line by line).
    ideasReveal: {
        trigger: 85,
        headingDuration: 900,
        headingStagger: 90,
        headingEase: [.16, 1, .3, 1],
        copyDelay: 350,
        copyDuration: 900,
        copyStagger: 110,
        copyEase: [.16, 1, .3, 1],
    },
    // Stage durations use timeline milliseconds. Speed maps the timeline to scroll distance.
    ideas: {
        speed: 1.2,
        approach: 1000,
        fade: 1000,
        flight: 2000,
        gap: 100,
        rotationSpeed: 1,
        dashSpeed: 1,
        flightEase: [.53, 0, .37, .97],
    },
};
