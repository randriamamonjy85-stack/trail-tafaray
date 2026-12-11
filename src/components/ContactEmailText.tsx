import { Fragment } from "react";

export default function ContactEmailText({ text }: { text: string }) {
  const parts = text.split("trailtafaray@gmail.com");
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <a className="underline" href="mailto:trailtafaray@gmail.com">trailtafaray@gmail.com</a>}
      {part}
    </Fragment>
  ));
}
