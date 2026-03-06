export function generateUUID(): string {
    // UUIDv7 Generation Logic
    const timestamp = Date.now();
    const timeHex = timestamp.toString(16).padStart(12, '0');

    const getRandomHex = (length: number) => {
        let result = '';
        for (let i = 0; i < length; i++) {
            result += Math.floor(Math.random() * 16).toString(16);
        }
        return result;
    };

    const timeHigh = timeHex.slice(0, 8);
    const timeLow = timeHex.slice(8, 12);
    const version = '7';
    const randA = getRandomHex(3);
    const variant = (8 + Math.floor(Math.random() * 4)).toString(16); // 8, 9, A, B
    const randB = getRandomHex(15);

    return `${timeHigh}-${timeLow}-${version}${randA}-${variant}${randB.slice(0, 3)}-${randB.slice(3, 15)}`;
}
