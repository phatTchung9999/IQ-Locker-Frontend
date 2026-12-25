import { useState } from 'react';
import { useMediaQuery } from '@mui/material';
import './Comparison.css';

const products = ['IQLocker', 'Notion', 'NotebookLM', 'Quizlet', 'MyStudyLife', 'StudyFetch'];

const features = [
  ['Organize files by course', 'yes', 'yes', 'yes', 'partial', 'no', 'yes'],
  ['Find syllabus deadlines', 'yes', 'partial', 'partial', 'no', 'partial', 'partial'],
  ['Track upcoming assignments', 'yes', 'yes', 'no', 'no', 'yes', 'partial'],
  ['Get reminders', 'yes', 'yes', 'no', 'no', 'yes', 'no'],
  ['Test your knowledge', 'yes', 'partial', 'yes', 'yes', 'no', 'yes'],
  ['Generate practice quizzes', 'yes', 'partial', 'yes', 'yes', 'no', 'yes'],
  ['Check answers against sources', 'yes', 'partial', 'yes', 'unknown', 'no', 'yes'],
  ['Intelligent AI agents', 'marked', 'yes', 'unknown', 'unknown', 'unknown', 'unknown'],
  ['Cost-optimized AI processing', 'marked', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown'],
];

const statuses = {
  yes: 'Included',
  partial: 'Partial support',
  no: 'Unavailable',
  unknown: 'Unknown',
  marked: 'Included, marked with an asterisk',
};

export default function Comparison() {
  const compact = useMediaQuery('(max-width:760px)');
  const [alternative, setAlternative] = useState('Notion');
  const columns = compact ? [0, products.indexOf(alternative)] : products.map((_, index) => index);

  return (
    <section className="locker-comparison" id="compare" aria-labelledby="locker-compare-title">
      <div className="locker-wrap">
        <h2 id="locker-compare-title">How is IQLocker different?</h2>
        {compact && (
          <label>Compare IQLocker with
            <select value={alternative} onChange={event => setAlternative(event.target.value)}>
              {products.slice(1).map(product => <option key={product}>{product}</option>)}
            </select>
          </label>
        )}
        <div className="locker-comparison-card" role="region" aria-label="Product comparison" tabIndex={0}>
          <table aria-labelledby="locker-compare-title">
            <thead>
              <tr>
                <td></td>
                {columns.map(index => <th key={products[index]} scope="col">{products[index]}</th>)}
              </tr>
            </thead>
            <tbody>
              {features.map(([feature, ...ratings]) => (
                <tr key={feature}>
                  <th scope="row">{feature}</th>
                  {columns.map(index => {
                  const rating = ratings[index];
                  const label = statuses[rating];
                  return (
                    <td key={products[index]}>
                      {rating === 'yes' || rating === 'marked' ? (
                        <>
                          <svg width="22" height="22" viewBox="0 0 24 24" role="img" aria-label={label}>
                            <path d="m4 12 5 5L20 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {rating === 'marked' && <sup aria-hidden="true">*</sup>}
                        </>
                      ) : <span>{label}</span>}
                    </td>
                  );
                })}
              </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
