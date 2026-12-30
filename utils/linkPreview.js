const ogs = require('open-graph-scraper');

const parse = url => { try { return new URL(url); } catch { return null; } };

const youTubeId = (url) => {
    if (url?.hostname === 'youtu.be') return url.pathname.slice(1);
    if (url?.hostname.includes('youtube.com')) return url.searchParams.get('v');
    return null;
};

// Title and picture for a link or video. A page that cannot be read still gets its site's icon.
async function linkPreview(link) {
    const url = parse(link);
    let page = {};
    try {
        page = (await ogs({ url: link })).result || {};
    } catch (err) {
        console.log("OG Scraping Error : ", err?.result?.error || err.message);
    }
    const id = youTubeId(url);
    const icon = url ? `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=128` : '';
    return {
        Original_title: page.ogTitle || '',
        Thumbnail_url: id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : page.ogImage?.[0]?.url || icon
    };
}

module.exports = linkPreview;
