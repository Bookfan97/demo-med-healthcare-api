'use client';
import {fetchData, submit} from './actions';
import {useEffect, useState} from 'react';
import {Button} from "@/components/ui/button";

export type Patient = {
    patient_id: string;
    name: string;
    age: number;
    gender: string;
    blood_pressure: string;
    temperature: number;
    visit_date: string;
    diagnosis: string;
    medications: string;
    totalRiskScore: number;
    hasDataIssue: boolean;
}

export type resultData = {
    high_risk_patients: string[];
    fever_patients: string[];
    data_quality_issues: string[];
}

function validBP(blood_pressure: string) {
    if (!blood_pressure) {
        return false;
    }

    const bp = blood_pressure.split('/');

    if (bp.length !== 2) {
        return false;
    }

    const systolicStr = bp[0].trim();
    const diastolicStr = bp[1].trim();

    if (systolicStr === '' || diastolicStr === '') {
        return false;
    }

    const systolic = Number(systolicStr);
    const diastolic = Number(diastolicStr);

    return !isNaN(systolic) && !isNaN(diastolic) && systolic > 0 && diastolic > 0;
}

function calculateBPScore(blood_pressure: string | undefined) {
// Blood Pressure Risk
// Note: If systolic and diastolic readings fall into different risk categories, use the higher risk stage for scoring.
//
// Normal (Systolic <120 AND Diastolic <80): 1 points
// Elevated (Systolic 120‑129 AND Diastolic <80): 2 points
// Stage 1 (Systolic 130‑139 OR Diastolic 80‑89): 3 points
// Stage 2 (Systolic ≥140 OR Diastolic ≥90): 4 points
// Invalid/Missing Data (0 points):
// • Missing systolic or diastolic values (e.g., "150/" or "/90")
// • Non-numeric values (e.g., "INVALID", "N/A")
// • Null, undefined, or empty values

    const valid = validBP(blood_pressure);
    if (!valid) {
        return 0;
    }

    const bp = blood_pressure.split('/');
    const systolic = Number(bp[0]);
    const diastolic = Number(bp[1]);

    if (isNaN(systolic) || isNaN(diastolic)) {
        return 0;
    }

    if (systolic < 120 && diastolic < 80) {
        return 0;
    }

    if ((systolic < 129 && systolic > 120) && (diastolic < 80)) {
        return 1;
    }

    const systolicScore = systolic >= 140 ? 3 : (systolic >= 130 ? 2 : 0);
    const diastolicScore = diastolic >= 90 ? 3 : (diastolic >= 80 ? 2 : 0);

    return Math.max(systolicScore, diastolicScore);
}

function calculateTempScore(temperature: number | undefined) {
    // Temperature Risk
    // Normal (≤99.5°F): 0 points
    // Low Fever (99.6-100.9°F): 1 point
    // High Fever (≥‮0.101‬°F): 2 points
    // Invalid/Missing Data (0 points):
    // • Non-numeric values (e.g., "TEMP_ERROR", "invalid")
    // • Null, undefined, or empty values

    if (!temperature) {
        return 0;
    }

    if (temperature >= 101.0) {
        return 2;
    } else if (temperature > 99.6 && temperature < 100.9) {
        return 1;
    }

    return 0;
}

function calculateAgeScore(age: number | undefined) {
    // Age Risk
    // Under 40 (<40 years): 1 points
    // 40-65 (40-65 years, inclusive): 1 point
    // Over 65 (>65 years): 2 points
    // Invalid/Missing Data (0 points):
    // • Null, undefined, or empty values
    // • Non-numeric strings (e.g., "fifty-three", "unknown")

    if (!age) {
        return 0;
    }

    if (age > 65) {
        return 2;
    } else if (age >= 40 && age <= 65) {
        return 1;
    }

    return 0;
}

function calculateRiskScore(patient: any) {
    const bpScore = calculateBPScore(patient.blood_pressure);
    const tempScore = calculateTempScore(patient.temperature);
    const ageScore = calculateAgeScore(patient.age);
    console.log("[" + patient.patient_id + "] : " + (bpScore + tempScore + ageScore) + " = BP: " + bpScore + " Temp: " + tempScore + " Age: " + ageScore);
    return bpScore + tempScore + ageScore;
}

function checkDataIssue(patient: any) {
    const missingRequiredFields =
        !patient.patient_id ||
        !patient.gender ||
        !patient.diagnosis ||
        !patient.medications;

    if (missingRequiredFields) return true;

    if (typeof patient.age !== 'number' || patient.age < 0) return true;
    if (typeof patient.temperature !== 'number' || patient.temperature <= 0) return true;

    if (!validBP(patient.blood_pressure)) return true;

    return false;
}

async function formattedData(rawData: any): Promise<Patient[]> {
    if (!Array.isArray(rawData)) return [];
    return rawData.flat().map((patient: Patient) => ({
        patient_id: patient.patient_id || '',
        name: patient.name || '',
        age: Number(patient.age) || -1,
        gender: patient.gender || '',
        blood_pressure: patient.blood_pressure || String,
        temperature: Number(patient.temperature) || -1,
        visit_date: patient.visit_date || '',
        diagnosis: patient.diagnosis || '',
        medications: patient.medications || '',
        totalRiskScore: calculateRiskScore(patient),
        hasDataIssue: checkDataIssue(patient)
    }));
}


async function calculateResults(data: Patient[]): Promise<resultData> {
    const results: resultData = {
        high_risk_patients: data.filter(p => p.totalRiskScore >= 4).map(p => p.patient_id),
        fever_patients: data.filter(p => p.temperature > 99.6).map(p => p.patient_id),
        data_quality_issues: data.filter(p => p.hasDataIssue ).map(p => p.patient_id),
    };
    return results;
}

async function submitData(patientData: resultData | undefined) {
    await submit(patientData)
}

export default function Home() {
    const [rawData, setRawData] = useState<any>();
    const [patientData, setPatientData] = useState<Patient[]>();
    const [result, setResult] = useState<resultData>();

    const hasData = result && (
        result.high_risk_patients.length > 0 ||
        result.fever_patients.length > 0 ||
        result.data_quality_issues.length > 0
    );

    const correct = result && (
        result.high_risk_patients.length == 20 &&
        result.fever_patients.length == 9 &&
        result.data_quality_issues.length == 8
    );

    useEffect(() => {
        let isMounted = true;

        const loadData = async () => {
            try {
                const raw = await fetchData();
                if (!isMounted) return;
                setRawData(raw);

                const formatted = await formattedData(raw);
                if (!isMounted) return;
                setPatientData(formatted);

                const results = await calculateResults(formatted);
                if (!isMounted) return;
                setResult(results);
            } catch (error) {
                console.error("Error in data processing pipeline:", error);
            }
        };

        loadData();

        return () => {
            isMounted = false;
        };
    }, []); // Empty dependency array: run once on mount


    async function reCalculate(result: resultData | undefined) {
        setResult(undefined);
        const results = await calculateResults(patientData);
        setResult(results);
    }

    return <div>
        <div>=========================================================================================</div>
        <div>Result: {result ? JSON.stringify(result) : 'Loading...'}</div>
        <div>=========================================================================================</div>
        <Button disabled={!correct} onClick={() => submitData(result)}>
            {!hasData ? "Calculating..." : "Submit"}
        </Button>
    </div>
}
