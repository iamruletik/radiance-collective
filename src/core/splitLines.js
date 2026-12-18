export default function splitLines(block) {
    let text = block.textContent
    let textNode = block.firstChild
    let words = [...text.matchAll(/\S+/g)]
    let range = document.createRange()
    let lines = []
    for (let word of words) {
        range.setStart(textNode, word.index)
        range.setEnd(textNode, word.index + word[0].length)
        let top = range.getBoundingClientRect().top
        let line = lines.at(-1)
        if (!line || Math.abs(line.top - top) > 1) {
            lines.push({ top, start: word.index, end: word.index + word[0].length })
        } else line.end = word.index + word[0].length
    }
    block.replaceChildren(...lines.map(({ start, end }) => {
        let line = document.createElement('span')
        line.setAttribute('data-line', '')
        line.textContent = text.slice(start, end)
        return line
    }))
}
