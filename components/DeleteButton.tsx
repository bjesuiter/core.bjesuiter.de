export function DeleteButton({ action }: { action: string }) {
  return (
    <form action={action} method="post">
      <button type="submit" className="primary-btn">
        Delete
      </button>
    </form>
  );
}
