const PaginationDemo = ({ initialPage }: { initialPage: number }) => <p>{initialPage}</p>;

export const Story = () => <PaginationDemo initialPage={1} />;
