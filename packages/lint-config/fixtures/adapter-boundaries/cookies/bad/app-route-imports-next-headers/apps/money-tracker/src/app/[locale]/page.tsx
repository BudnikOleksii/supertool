import { headers } from 'next/headers';

const Page = async () => <p>{(await headers()).get('host')}</p>;

export default Page;
