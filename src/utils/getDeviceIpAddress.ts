const IP_V4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const IP_V6_REGEX = /^[0-9a-fA-F:]+$/;

export async function getDeviceIpAddress(): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5_000);

    try {
        const res = await fetch("https://api.ipify.org/?format=json", {
            method: "GET",
            signal: controller.signal,
        });

        if (res.status !== 200) {
            return "::1";
        }

        const { ip } = await res.json();

        if (typeof ip !== 'string' || (!IP_V4_REGEX.test(ip) && !IP_V6_REGEX.test(ip))) {
            return "::1";
        }

        return ip;
    } catch {
        return "::1";
    } finally {
        clearTimeout(timeoutId);
    }
}