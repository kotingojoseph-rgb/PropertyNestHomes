const pool = require("../config/db");

const createProperty = async (req, res) => {
  try {

    const {
      title,
      description,
      price,
      country,
      state_province,
      city,
      address,
      postal_code,
      currency,
      bedrooms,
      bathrooms,
      property_type,
      area,
      garage,
      year_built,
      property_registration_id
    } = req.body;

    const normalizedPropertyRegistrationId =
      String(property_registration_id || "").trim();


    const owner_id = req.user.id;


    const result = await pool.query(
      `
      INSERT INTO properties
      (
        title,
        description,
        price,
        country,
        state_province,
        city,
        address,
        postal_code,
        currency,
        bedrooms,
        bathrooms,
        property_type,
        area,
        garage,
        year_built,
        status,
        owner_id,
        verification_status,
        property_registration_id
      )

      VALUES
      (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,
        $10,$11,$12,$13,$14,$15,
        'Pending Review',
        $16,
        'pending',
        $17
      )

      RETURNING *
      `,
      [
        title,
        description,
        price,
        country,
        state_province,
        city,
        address,
        postal_code,
        currency,
        bedrooms,
        bathrooms,
        property_type,
        area || null,
        garage || null,
        year_built || null,
        owner_id,
        normalizedPropertyRegistrationId
      ]
    );


    res.status(201).json({
      message: "Property submitted for verification",
      property: result.rows[0]
    });


  } catch (error) {

    console.error("createProperty error:", error);

    res.status(500).json({
      error: error.message
    });

  }
};
const getAllProperties = async (req, res) => {
  try {
    const { country } = req.query;

    const values = [];
    let whereClause = `WHERE p.verification_status = 'verified'`;

    if (country) {
      values.push(country);
      whereClause += ` AND p.country = $${values.length}`;
    }

    const query = `
      SELECT
        p.*,
        pi.image_url AS cover_image,
        active_promotion.plan AS promotion_plan,
        active_promotion.end_date AS promotion_end_date
      FROM properties p
      LEFT JOIN property_images pi
        ON pi.property_id = p.id
       AND pi.is_cover = true
      LEFT JOIN LATERAL (
        SELECT
          pp.plan,
          pp.end_date
        FROM property_promotions pp
        WHERE pp.property_id = p.id
          AND pp.status = 'active'
          AND (pp.end_date IS NULL OR pp.end_date >= CURRENT_DATE)
        ORDER BY
          CASE pp.plan
            WHEN 'business' THEN 3
            WHEN 'premium' THEN 2
            WHEN 'featured' THEN 1
            ELSE 0
          END DESC,
          pp.created_at DESC
        LIMIT 1
      ) active_promotion ON TRUE
      ${whereClause}
      ORDER BY
        CASE active_promotion.plan
          WHEN 'business' THEN 3
          WHEN 'premium' THEN 2
          WHEN 'featured' THEN 1
          ELSE 0
        END DESC,
        p.created_at DESC
    `;

    const result = await pool.query(query, values);

    res.json(result.rows);

  } catch (error) {
    console.error("getAllProperties error:", error);

    res.status(500).json({
      error: error.message
    });
  }
};



const getPropertyById = async (req, res) => {

  try {

    const { id } = req.params;

    const result = await pool.query(
      `
      SELECT
        properties.*,
        users.full_name AS owner_name,
        users.email AS owner_email,
        users.phone AS owner_phone,
        pi.image_url AS cover_image
      FROM properties
      JOIN users
      ON properties.owner_id = users.id
      LEFT JOIN property_images pi
      ON pi.property_id = properties.id
      AND pi.is_cover = true
      WHERE properties.id = $1
      AND properties.verification_status = 'verified'
      `,
      [id]
    );


    if (result.rows.length === 0) {

      return res.status(404).json({
        message: "Property not found"
      });

    }


    res.json(result.rows[0]);


  } catch(error) {

    console.error("getPropertyById error:", error);

    res.status(500).json({
      error:error.message
    });

  }

};



const getMyProperties = async (req,res)=>{

  try{

    const owner_id = req.user.id;


    const result = await pool.query(
      `
      SELECT
        p.*,
        pi.image_url AS cover_image
      FROM properties p

      LEFT JOIN property_images pi
      ON pi.property_id = p.id
      AND pi.is_cover = true

      WHERE p.owner_id = $1

      ORDER BY p.created_at DESC
      `,
      [owner_id]
    );


    res.json(result.rows);


  }catch(error){

    console.error("getMyProperties error:",error);

    res.status(500).json({
      error:error.message
    });

  }

};
const updateProperty = async (req, res) => {

  try {

    const { id } = req.params;

    const check = await pool.query(
      `SELECT owner_id FROM properties WHERE id = $1`,
      [id]
    );


    if (check.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found"
      });
    }


    if (check.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({
        message: "Not authorized"
      });
    }


    const {
      title,
      description,
      price,
      country,
      state_province,
      city,
      address,
      postal_code,
      currency,
      bedrooms,
      bathrooms,
      property_type,
      area,
      garage,
      year_built
    } = req.body;


    const result = await pool.query(
      `
      UPDATE properties
      SET
        title=$1,
        description=$2,
        price=$3,
        country=$4,
        state_province=$5,
        city=$6,
        address=$7,
        postal_code=$8,
        currency=$9,
        bedrooms=$10,
        bathrooms=$11,
        property_type=$12,
        area=$13,
        garage=$14,
        year_built=$15,
        status='Pending Review',
        verification_status='pending',
        verification_notes=NULL,
        verified_at=NULL,
        verified_by=NULL,
        propertynest_id=NULL
      WHERE id=$16
      RETURNING *
      `,
      [
        title,
        description,
        price,
        country,
        state_province,
        city,
        address,
        postal_code,
        currency,
        bedrooms,
        bathrooms,
        property_type,
        area || null,
        garage || null,
        year_built || null,
        id
      ]
    );


    res.json({
      message:"Property updated and sent for verification",
      property:result.rows[0]
    });


  } catch(error){

    res.status(500).json({
      error:error.message
    });

  }

};


const deleteProperty = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
      DELETE FROM properties
      WHERE id = $1
      AND owner_id = $2
      RETURNING id
      `,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found or you are not authorized to delete it",
      });
    }

    res.json({
      message: "Property deleted successfully",
    });
  } catch (error) {
    console.error("deleteProperty error:", error);

    res.status(500).json({
      error: error.message,
    });
  }
};

const uploadPropertyImage = async (req, res) => {
  try {

    const { id } = req.params;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "Please upload images"
      });
    }


    const property = await pool.query(
      `
      SELECT owner_id
      FROM properties
      WHERE id=$1
      `,
      [id]
    );


    if (property.rows.length === 0) {
      return res.status(404).json({
        message:"Property not found"
      });
    }


    const isOwner =
      Number(property.rows[0].owner_id) === Number(req.user.id);

    const isAdmin =
      String(req.user.role || "").trim().toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: "Not authorized",
      });
    }


// Check whether this property already has a cover image.
const existingCover = await pool.query(
  `
  SELECT id
  FROM property_images
  WHERE property_id = $1
    AND is_cover = true
  LIMIT 1
  `,
  [id]
);

let hasCover = existingCover.rows.length > 0;

for (const file of req.files) {
  // Only the first uploaded image becomes the cover when
  // the property does not already have one.
  const makeCover = !hasCover;

  await pool.query(
    `
    INSERT INTO property_images
    (
      property_id,
      image_url,
      is_cover
    )
    VALUES
    ($1, $2, $3)
    `,
    [
      id,
      file.path,
      makeCover
    ]
  );

  if (makeCover) {
    hasCover = true;
  }
}


    res.json({
      message:"Images uploaded successfully"
    });


  } catch(error){

    console.error("uploadPropertyImage error:",error);

    res.status(500).json({
      error:error.message
    });

  }
};



const getPropertyImages = async (req,res)=>{

  try{

    const {id}=req.params;


    const result = await pool.query(
      `
      SELECT
        id,
        image_url,
        is_cover,
        uploaded_at
      FROM property_images
      WHERE property_id=$1
      ORDER BY is_cover DESC, uploaded_at ASC
      `,
      [id]
    );


    res.json(result.rows);


  }catch(error){

    res.status(500).json({
      error:error.message
    });

  }

};



const setCoverImage = async (req, res) => {
  try {
    const { id, imageId } = req.params;

    // Check property ownership before changing any image.
    const property = await pool.query(
      `
      SELECT owner_id
      FROM properties
      WHERE id = $1
      `,
      [id]
    );

    if (property.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    const isOwner =
      Number(property.rows[0].owner_id) === Number(req.user.id);

    const isAdmin =
      String(req.user.role || "").trim().toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: "You are not authorized to change this property's cover image",
      });
    }

    // Confirm the requested image belongs to this property.
    const image = await pool.query(
      `
      SELECT id
      FROM property_images
      WHERE id = $1
      AND property_id = $2
      `,
      [imageId, id]
    );

    if (image.rows.length === 0) {
      return res.status(404).json({
        message: "Image not found",
      });
    }

    // Remove the current cover image.
    await pool.query(
      `
      UPDATE property_images
      SET is_cover = false
      WHERE property_id = $1
      `,
      [id]
    );

    // Set the requested image as the new cover.
    const result = await pool.query(
      `
      UPDATE property_images
      SET is_cover = true
      WHERE id = $1
      AND property_id = $2
      RETURNING *
      `,
      [imageId, id]
    );

    res.json({
      message: "Cover image updated",
      image: result.rows[0],
    });
  } catch (error) {
    console.error("setCoverImage error:", error);

    res.status(500).json({
      error: error.message,
    });
  }
};
const uploadPropertyDocument = async (req, res) => {
  try {

    const { id } = req.params;

    const { document_type } = req.body;


    // Check property ownership
    const property = await pool.query(
      `
      SELECT owner_id
      FROM properties
      WHERE id = $1
      `,
      [id]
    );


    if (property.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found"
      });
    }


    const isOwner =
      Number(property.rows[0].owner_id) === Number(req.user.id);

    const isAdmin =
      String(req.user.role || "").trim().toLowerCase() === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: "You are not authorized to upload documents for this property",
      });
    }


    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a document"
      });
    }


    const result = await pool.query(
      `
      INSERT INTO property_documents
      (
        property_id,
        document_type,
        document_name,
        document_url
      )

      VALUES
      ($1,$2,$3,$4)

      RETURNING *
      `,
      [
        id,
        document_type,
        req.file.originalname,
        req.file.path
      ]
    );


    res.status(201).json({
      message: "Document uploaded successfully",
      document: result.rows[0]
    });


  } catch(error) {

    console.error("uploadPropertyDocument error:", error);

    res.status(500).json({
      error:error.message
    });

  }
};

const getPropertyDocuments = async (req, res) => {
  try {
    const { id } = req.params;

    const property = await pool.query(
      `
      SELECT owner_id
      FROM properties
      WHERE id = $1
      `,
      [id]
    );

    if (property.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    const isOwner =
      Number(property.rows[0].owner_id) === Number(req.user.id);

    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: "You are not authorized to view these documents",
      });
    }

    const result = await pool.query(
      `
      SELECT
        id,
        property_id,
        document_type,
        document_name,
        document_url,
        uploaded_at
      FROM property_documents
      WHERE property_id = $1
      ORDER BY uploaded_at DESC
      `,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("getPropertyDocuments error:", error);

    res.status(500).json({
      error: error.message,
    });
  }
};




module.exports = {
  createProperty,
  getAllProperties,
  getPropertyById,
  getMyProperties,
  updateProperty,
  deleteProperty,
  uploadPropertyImage,
  getPropertyImages,
  setCoverImage,
  uploadPropertyDocument,
  getPropertyDocuments
};
