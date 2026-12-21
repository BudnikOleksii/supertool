const apiUrl = process.env.API_URL;

export default { rewrites: () => [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }] };
